import { Image } from "react-native";
import type { StreetTile } from "@/features/nearby/street-map";

export type NearbyStreetTileProps = {
  tile: StreetTile;
  onLoad: () => void;
  onError: () => void;
};

const headers = {
  "User-Agent": "KeepItGreen-KierratysAppi/0.1 (+https://github.com/roopeaal/KierratysAppi)",
};

export function NearbyStreetTile({ tile, onLoad, onError }: NearbyStreetTileProps) {
  return (
    <Image
      source={{ uri: tile.url, headers }}
      resizeMode="stretch"
      fadeDuration={0}
      accessible={false}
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
