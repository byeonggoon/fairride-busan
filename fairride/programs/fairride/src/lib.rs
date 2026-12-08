use anchor_lang::prelude::*;
use anchor_lang::solana_program::hash::hashv;

declare_id!("f9cyZ7MFRDGhS3cTag161Y8DJYV1YU4dQb8bGPms7f5");

/// 페어라이드: 택시 탑승 기록을 사후 변조 불가하게 고정한다.
/// 체인에는 솔트 해시만 올라간다. GPS 원본·번호판은 승객 기기에만 있다.
#[program]
pub mod fairride {
    use super::*;

    /// 판정 권한자(부산시 담당 키)를 정한다. 한 번만 호출.
    pub fn init_config(ctx: Context<InitConfig>, authority: Pubkey) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.authority = authority;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// 탑승 직후: 출발 정보 해시와 예상 요금 범위를 고정한다.
    pub fn open_ride(
        ctx: Context<OpenRide>,
        ride_id: u64,
        commit_hash: [u8; 32],
        est_min: u32,
        est_max: u32,
    ) -> Result<()> {
        require!(est_min <= est_max, FairError::BadRange);
        let now = Clock::get()?.unix_timestamp;
        let r = &mut ctx.accounts.ride;
        r.rider = ctx.accounts.rider.key();
        r.ride_id = ride_id;
        r.commit_hash = commit_hash;
        r.est_min = est_min;
        r.est_max = est_max;
        r.chain = commit_hash;
        r.checkpoints = 0;
        r.start_ts = now;
        r.last_ts = now;
        r.status = RideStatus::Open;
        r.bump = ctx.bumps.ride;
        Ok(())
    }

    /// 주행 중: 한 구간 GPS 점들의 Merkle root를 해시 체인에 잇는다.
    pub fn checkpoint(ctx: Context<RiderAction>, root: [u8; 32]) -> Result<()> {
        let r = &mut ctx.accounts.ride;
        require!(r.status == RideStatus::Open, FairError::NotOpen);
        r.chain = hashv(&[&r.chain, &root]).to_bytes();
        r.checkpoints = r.checkpoints.checked_add(1).ok_or(FairError::Overflow)?;
        r.last_ts = Clock::get()?.unix_timestamp;
        emit!(Checkpointed { ride: r.key(), index: r.checkpoints, root, ts: r.last_ts });
        Ok(())
    }

    /// 하차: 마지막 구간, 청구액, 실주행 기준 정상 요금 범위를 고정하고 판정한다.
    pub fn close_ride(
        ctx: Context<RiderAction>,
        final_root: [u8; 32],
        charged: u32,
        fair_min: u32,
        fair_max: u32,
    ) -> Result<()> {
        require!(fair_min <= fair_max, FairError::BadRange);
        let r = &mut ctx.accounts.ride;
        require!(r.status == RideStatus::Open, FairError::NotOpen);
        r.chain = hashv(&[&r.chain, &final_root]).to_bytes();
        r.checkpoints = r.checkpoints.checked_add(1).ok_or(FairError::Overflow)?;
        r.end_ts = Clock::get()?.unix_timestamp;
        r.last_ts = r.end_ts;
        r.charged = charged;
        r.fair_min = fair_min;
        r.fair_max = fair_max;
        r.verdict = verdict(charged, fair_max);
        r.status = RideStatus::Closed;
        emit!(RideClosed { ride: r.key(), charged, fair_max, verdict: r.verdict as u8 });
        Ok(())
    }

    /// 기사 옵트인: 본인 지갑으로만 프로필을 만든다(자격번호·실명 없음).
    pub fn register_driver(ctx: Context<RegisterDriver>) -> Result<()> {
        let d = &mut ctx.accounts.driver_profile;
        d.driver = ctx.accounts.driver.key();
        d.fair_rides = 0;
        d.bump = ctx.bumps.driver_profile;
        Ok(())
    }

    /// 정상 판정 운행에 기사가 공동 서명하면 페어 운행 1건이 쌓인다.
    pub fn driver_cosign(ctx: Context<DriverCosign>) -> Result<()> {
        let r = &mut ctx.accounts.ride;
        require!(r.status == RideStatus::Closed, FairError::NotClosed);
        require!(r.verdict == Verdict::Fair, FairError::NotFair);
        require!(r.driver == Pubkey::default(), FairError::AlreadyCosigned);
        r.driver = ctx.accounts.driver.key();
        let d = &mut ctx.accounts.driver_profile;
        d.fair_rides = d.fair_rides.checked_add(1).ok_or(FairError::Overflow)?;
        Ok(())
    }

    /// 신고: 증거 패키지 전체의 솔트 해시를 고정한다. 기사와 연결하지 않는다.
    pub fn file_dispute(ctx: Context<RiderAction>, package_hash: [u8; 32]) -> Result<()> {
        let r = &mut ctx.accounts.ride;
        require!(r.status == RideStatus::Closed, FairError::NotClosed);
        r.package_hash = package_hash;
        r.status = RideStatus::Disputed;
        Ok(())
    }

    /// 판정: 권한자(시청)만 기록한다.
    pub fn resolve_dispute(ctx: Context<Resolve>, upheld: bool) -> Result<()> {
        let r = &mut ctx.accounts.ride;
        require!(r.status == RideStatus::Disputed, FairError::NotDisputed);
        r.status = if upheld { RideStatus::Upheld } else { RideStatus::Dismissed };
        Ok(())
    }
}

/// 청구액이 정상 상한의 110% 이하면 정상, 150% 이하면 확인 필요, 그 위는 과다 청구.
pub fn verdict(charged: u32, fair_max: u32) -> Verdict {
    let c = charged as u64 * 100;
    let m = fair_max as u64;
    if c <= m * 110 {
        Verdict::Fair
    } else if c <= m * 150 {
        Verdict::Check
    } else {
        Verdict::Overcharge
    }
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(ride_id: u64)]
pub struct OpenRide<'info> {
    #[account(
        init,
        payer = fee_payer,
        space = 8 + Ride::INIT_SPACE,
        seeds = [b"ride", rider.key().as_ref(), &ride_id.to_le_bytes()],
        bump
    )]
    pub ride: Account<'info, Ride>,
    pub rider: Signer<'info>,
    /// 수수료·렌트 대납(relayer). 승객은 SOL이 없어도 된다.
    #[account(mut)]
    pub fee_payer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RiderAction<'info> {
    #[account(mut, has_one = rider @ FairError::NotRider)]
    pub ride: Account<'info, Ride>,
    pub rider: Signer<'info>,
}

#[derive(Accounts)]
pub struct RegisterDriver<'info> {
    #[account(
        init,
        payer = fee_payer,
        space = 8 + DriverProfile::INIT_SPACE,
        seeds = [b"driver", driver.key().as_ref()],
        bump
    )]
    pub driver_profile: Account<'info, DriverProfile>,
    pub driver: Signer<'info>,
    #[account(mut)]
    pub fee_payer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct DriverCosign<'info> {
    #[account(mut)]
    pub ride: Account<'info, Ride>,
    #[account(mut, seeds = [b"driver", driver.key().as_ref()], bump = driver_profile.bump, has_one = driver)]
    pub driver_profile: Account<'info, DriverProfile>,
    pub driver: Signer<'info>,
    /// 승객도 함께 서명해야 기사가 남의 운행에 끼어들 수 없다.
    #[account(address = ride.rider @ FairError::NotRider)]
    pub rider: Signer<'info>,
}

#[derive(Accounts)]
pub struct Resolve<'info> {
    #[account(mut)]
    pub ride: Account<'info, Ride>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = authority @ FairError::NotAuthority)]
    pub config: Account<'info, Config>,
    pub authority: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub authority: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Ride {
    pub rider: Pubkey,
    pub ride_id: u64,
    pub commit_hash: [u8; 32],
    pub chain: [u8; 32],
    pub checkpoints: u32,
    pub est_min: u32,
    pub est_max: u32,
    pub fair_min: u32,
    pub fair_max: u32,
    pub charged: u32,
    pub start_ts: i64,
    pub last_ts: i64,
    pub end_ts: i64,
    pub status: RideStatus,
    pub verdict: Verdict,
    pub driver: Pubkey,
    pub package_hash: [u8; 32],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct DriverProfile {
    pub driver: Pubkey,
    pub fair_rides: u32,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum RideStatus {
    Open,
    Closed,
    Disputed,
    Upheld,
    Dismissed,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum Verdict {
    Pending,
    Fair,
    Check,
    Overcharge,
}

#[event]
pub struct Checkpointed {
    pub ride: Pubkey,
    pub index: u32,
    pub root: [u8; 32],
    pub ts: i64,
}

#[event]
pub struct RideClosed {
    pub ride: Pubkey,
    pub charged: u32,
    pub fair_max: u32,
    pub verdict: u8,
}

#[error_code]
pub enum FairError {
    #[msg("요금 범위가 잘못됨")]
    BadRange,
    #[msg("진행 중인 운행이 아님")]
    NotOpen,
    #[msg("종료된 운행이 아님")]
    NotClosed,
    #[msg("정상 판정 운행만 공동 서명 가능")]
    NotFair,
    #[msg("이미 공동 서명됨")]
    AlreadyCosigned,
    #[msg("신고 상태가 아님")]
    NotDisputed,
    #[msg("승객 서명이 아님")]
    NotRider,
    #[msg("판정 권한 없음")]
    NotAuthority,
    #[msg("숫자 넘침")]
    Overflow,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn verdict_bands() {
        assert_eq!(verdict(10_000, 10_000), Verdict::Fair);
        assert_eq!(verdict(11_000, 10_000), Verdict::Fair);
        assert_eq!(verdict(11_001, 10_000), Verdict::Check);
        assert_eq!(verdict(15_000, 10_000), Verdict::Check);
        assert_eq!(verdict(80_000, 10_000), Verdict::Overcharge);
    }
}
