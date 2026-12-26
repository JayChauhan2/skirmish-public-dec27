import { icon3dUrl, type Icon3DKind } from "../icons3d";

/** A transparent render of the 3D gem or potion flask. */
export const Icon3D = ({
  kind,
  size = 24,
  className,
}: {
  kind: Icon3DKind;
  size?: number;
  className?: string;
}) => {
  const url = icon3dUrl(kind);
  return (
    <img
      className={`icon3d${className ? ` ${className}` : ""}`}
      src={url}
      width={size}
      height={size}
      alt=""
      draggable={false}
      style={{ width: size, height: size, objectFit: "contain", verticalAlign: "middle", pointerEvents: "none" }}
    />
  );
};
