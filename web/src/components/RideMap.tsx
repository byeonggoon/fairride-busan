"use client";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Polyline, CircleMarker, useMap } from "react-leaflet";
import { useEffect } from "react";
import type { TrackPoint } from "@/lib/fare";

function Follow({ p }: { p?: TrackPoint }) {
  const map = useMap();
  useEffect(() => {
    if (p) map.panTo([p.lat, p.lng], { animate: true });
  }, [p, map]);
  return null;
}

export default function RideMap({
  track,
  dest,
  height = 260,
}: {
  track: TrackPoint[];
  dest?: { lat: number; lng: number };
  height?: number;
}) {
  const last = track[track.length - 1];
  const center: [number, number] = last ? [last.lat, last.lng] : dest ? [dest.lat, dest.lng] : [35.16, 129.13];
  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl border border-[var(--line)]">
      <MapContainer center={center} zoom={14} style={{ height: "100%", width: "100%" }} zoomControl={false}>
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {track.length > 1 && (
          <Polyline positions={track.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#004098", weight: 5 }} />
        )}
        {dest && <CircleMarker center={[dest.lat, dest.lng]} radius={8} pathOptions={{ color: "#e4007f", fillColor: "#e4007f", fillOpacity: 0.25 }} />}
        {last && <CircleMarker center={[last.lat, last.lng]} radius={7} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#004098", fillOpacity: 1 }} />}
        <Follow p={last} />
      </MapContainer>
    </div>
  );
}
