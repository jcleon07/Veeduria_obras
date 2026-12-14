import { divIcon } from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from "react-leaflet";
import { useNavigate } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "./LeafMap.css";
import type { SiteMapItem } from "../types/api.types";
import { toLatLngs } from "../utils/geometry";

const siteStyle = { color: "#00674F", weight: 6 };

const pinIcon = divIcon({
    className: "",
    html: `<svg viewBox="0 0 24 24" width="40" height="40" fill="#00674F" stroke="#ffffff" stroke-width="1">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
        <circle cx="12" cy="9" r="2.5" fill="#ffffff" />
    </svg>`,
    iconSize: [40, 40],
    iconAnchor: [20, 37],
    tooltipAnchor: [12, -22],
});

export default function LeafMap({ sites }: { sites: SiteMapItem[] }) {
    /** Dibuja cada obra en el mapa: un pin o una línea, según su geometría. Al hacer clic abre su página. */
    const navigate = useNavigate();

    return (
        <div className="h-full w-full overflow-hidden">
            <div className="map-container" role="region" aria-label="Mapa de las obras">
                <MapContainer
                    className="h-full w-full"
                    center={[4.6356, -74.0828]}
                    zoom={11}
                    scrollWheelZoom={false}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {sites.map((site) => {
                        const points = toLatLngs(site.geometry);
                        const eventHandlers = { click: () => navigate(`/works/${site.id}`) };
                        return site.geometry.type === "Point" ? (
                            <Marker key={site.id} position={points[0]} icon={pinIcon} eventHandlers={eventHandlers}>
                                <Tooltip>{site.name}</Tooltip>
                            </Marker>
                        ) : (
                            <Polyline key={site.id} positions={points} pathOptions={siteStyle} eventHandlers={eventHandlers}>
                                <Tooltip sticky>{site.name}</Tooltip>
                            </Polyline>
                        );
                    })}
                </MapContainer>
            </div>
        </div>
    );
}