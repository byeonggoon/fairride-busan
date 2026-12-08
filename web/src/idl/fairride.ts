/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/fairride.json`.
 */
export type Fairride = {
  "address": "f9cyZ7MFRDGhS3cTag161Y8DJYV1YU4dQb8bGPms7f5",
  "metadata": {
    "name": "fairride",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "docs": [
    "페어라이드: 택시 탑승 기록을 사후 변조 불가하게 고정한다.",
    "체인에는 솔트 해시만 올라간다. GPS 원본·번호판은 승객 기기에만 있다."
  ],
  "instructions": [
    {
      "name": "checkpoint",
      "docs": [
        "주행 중: 한 구간 GPS 점들의 Merkle root를 해시 체인에 잇는다."
      ],
      "discriminator": [
        213,
        200,
        19,
        204,
        240,
        143,
        184,
        252
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true
        },
        {
          "name": "rider",
          "signer": true,
          "relations": [
            "ride"
          ]
        }
      ],
      "args": [
        {
          "name": "root",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "closeRide",
      "docs": [
        "하차: 마지막 구간, 청구액, 실주행 기준 정상 요금 범위를 고정하고 판정한다."
      ],
      "discriminator": [
        200,
        238,
        85,
        191,
        109,
        87,
        100,
        89
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true
        },
        {
          "name": "rider",
          "signer": true,
          "relations": [
            "ride"
          ]
        }
      ],
      "args": [
        {
          "name": "finalRoot",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "charged",
          "type": "u32"
        },
        {
          "name": "fairMin",
          "type": "u32"
        },
        {
          "name": "fairMax",
          "type": "u32"
        }
      ]
    },
    {
      "name": "driverCosign",
      "docs": [
        "정상 판정 운행에 기사가 공동 서명하면 페어 운행 1건이 쌓인다."
      ],
      "discriminator": [
        51,
        5,
        217,
        17,
        200,
        31,
        109,
        116
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true
        },
        {
          "name": "driverProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  114,
                  105,
                  118,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "driver"
              }
            ]
          }
        },
        {
          "name": "driver",
          "signer": true,
          "relations": [
            "driverProfile"
          ]
        },
        {
          "name": "rider",
          "docs": [
            "승객도 함께 서명해야 기사가 남의 운행에 끼어들 수 없다."
          ],
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "fileDispute",
      "docs": [
        "신고: 증거 패키지 전체의 솔트 해시를 고정한다. 기사와 연결하지 않는다."
      ],
      "discriminator": [
        210,
        63,
        221,
        114,
        212,
        97,
        195,
        156
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true
        },
        {
          "name": "rider",
          "signer": true,
          "relations": [
            "ride"
          ]
        }
      ],
      "args": [
        {
          "name": "packageHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "initConfig",
      "docs": [
        "판정 권한자(부산시 담당 키)를 정한다. 한 번만 호출."
      ],
      "discriminator": [
        23,
        235,
        115,
        232,
        168,
        96,
        1,
        231
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "authority",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "openRide",
      "docs": [
        "탑승 직후: 출발 정보 해시와 예상 요금 범위를 고정한다."
      ],
      "discriminator": [
        204,
        127,
        192,
        229,
        85,
        205,
        224,
        65
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  105,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "rider"
              },
              {
                "kind": "arg",
                "path": "rideId"
              }
            ]
          }
        },
        {
          "name": "rider",
          "signer": true
        },
        {
          "name": "feePayer",
          "docs": [
            "수수료·렌트 대납(relayer). 승객은 SOL이 없어도 된다."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "rideId",
          "type": "u64"
        },
        {
          "name": "commitHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "estMin",
          "type": "u32"
        },
        {
          "name": "estMax",
          "type": "u32"
        }
      ]
    },
    {
      "name": "registerDriver",
      "docs": [
        "기사 옵트인: 본인 지갑으로만 프로필을 만든다(자격번호·실명 없음)."
      ],
      "discriminator": [
        111,
        15,
        228,
        191,
        92,
        150,
        88,
        27
      ],
      "accounts": [
        {
          "name": "driverProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  114,
                  105,
                  118,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "driver"
              }
            ]
          }
        },
        {
          "name": "driver",
          "signer": true
        },
        {
          "name": "feePayer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "resolveDispute",
      "docs": [
        "판정: 권한자(시청)만 기록한다."
      ],
      "discriminator": [
        231,
        6,
        202,
        6,
        96,
        103,
        12,
        230
      ],
      "accounts": [
        {
          "name": "ride",
          "writable": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "upheld",
          "type": "bool"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "driverProfile",
      "discriminator": [
        116,
        172,
        75,
        50,
        68,
        157,
        48,
        16
      ]
    },
    {
      "name": "ride",
      "discriminator": [
        227,
        31,
        10,
        115,
        113,
        207,
        13,
        112
      ]
    }
  ],
  "events": [
    {
      "name": "checkpointed",
      "discriminator": [
        98,
        75,
        60,
        154,
        157,
        193,
        32,
        209
      ]
    },
    {
      "name": "rideClosed",
      "discriminator": [
        74,
        201,
        59,
        220,
        61,
        105,
        19,
        19
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "badRange",
      "msg": "요금 범위가 잘못됨"
    },
    {
      "code": 6001,
      "name": "notOpen",
      "msg": "진행 중인 운행이 아님"
    },
    {
      "code": 6002,
      "name": "notClosed",
      "msg": "종료된 운행이 아님"
    },
    {
      "code": 6003,
      "name": "notFair",
      "msg": "정상 판정 운행만 공동 서명 가능"
    },
    {
      "code": 6004,
      "name": "alreadyCosigned",
      "msg": "이미 공동 서명됨"
    },
    {
      "code": 6005,
      "name": "notDisputed",
      "msg": "신고 상태가 아님"
    },
    {
      "code": 6006,
      "name": "notRider",
      "msg": "승객 서명이 아님"
    },
    {
      "code": 6007,
      "name": "notAuthority",
      "msg": "판정 권한 없음"
    },
    {
      "code": 6008,
      "name": "overflow",
      "msg": "숫자 넘침"
    }
  ],
  "types": [
    {
      "name": "checkpointed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "ride",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "root",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "config",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "driverProfile",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "driver",
            "type": "pubkey"
          },
          {
            "name": "fairRides",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "ride",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "rider",
            "type": "pubkey"
          },
          {
            "name": "rideId",
            "type": "u64"
          },
          {
            "name": "commitHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "chain",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "checkpoints",
            "type": "u32"
          },
          {
            "name": "estMin",
            "type": "u32"
          },
          {
            "name": "estMax",
            "type": "u32"
          },
          {
            "name": "fairMin",
            "type": "u32"
          },
          {
            "name": "fairMax",
            "type": "u32"
          },
          {
            "name": "charged",
            "type": "u32"
          },
          {
            "name": "startTs",
            "type": "i64"
          },
          {
            "name": "lastTs",
            "type": "i64"
          },
          {
            "name": "endTs",
            "type": "i64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "rideStatus"
              }
            }
          },
          {
            "name": "verdict",
            "type": {
              "defined": {
                "name": "verdict"
              }
            }
          },
          {
            "name": "driver",
            "type": "pubkey"
          },
          {
            "name": "packageHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "rideClosed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "ride",
            "type": "pubkey"
          },
          {
            "name": "charged",
            "type": "u32"
          },
          {
            "name": "fairMax",
            "type": "u32"
          },
          {
            "name": "verdict",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "rideStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "closed"
          },
          {
            "name": "disputed"
          },
          {
            "name": "upheld"
          },
          {
            "name": "dismissed"
          }
        ]
      }
    },
    {
      "name": "verdict",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "fair"
          },
          {
            "name": "check"
          },
          {
            "name": "overcharge"
          }
        ]
      }
    }
  ]
};
