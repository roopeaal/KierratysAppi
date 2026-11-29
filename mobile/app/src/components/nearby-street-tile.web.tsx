import type { NearbyStreetTileProps } from "./nearby-street-tile";

export function NearbyStreetTile({ tile, onLoad, onError }: NearbyStreetTileProps) {
  return (
    <img
      alt=""
      referrerPolicy="origin"
      src={tile.url}
      draggable={false}
      onLoad={onLoad}
      onError={onError}
      style={{
        position: "absolute",
        left: `${tile.left}%`,
        top: `${tile.top}%`,
        width: `${tile.width}%`,
        height: `${tile.height}%`,
      }}
    />
  );
}
