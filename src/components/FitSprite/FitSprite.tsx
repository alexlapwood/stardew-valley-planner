import Sprite from "../Sprite/Sprite";

interface ISpriteBox {
  height: number;
  src: string;
  width: number;
  x: number;
  y: number;
}

interface IUnderSprite extends ISpriteBox {
  dx: number;
  dy: number;
}

// under are the pieces that go under the sprite, at dx, dy from its top-left.
// The game draws a flipped look as its sprite mirrored (SV › Furniture.draw).
interface IProps extends ISpriteBox {
  flipped?: boolean;
  size: number;
  under?: readonly IUnderSprite[];
}

// A building is many times bigger than a menu icon, so it shrinks to fit the
// icon box, in the middle of the box. The scale makes a stacking context, so
// a piece with a z-index of -1 goes under the sprite and not under the row.
export default function FitSprite(props: IProps) {
  const scale = () =>
    Math.min(1, props.size / Math.max(props.width, props.height));

  return (
    <div
      class="FitSprite"
      style={{
        height: `${props.size}px`,
        overflow: "hidden",
        position: "relative",
        transform: props.flipped === true ? "scaleX(-1)" : undefined,
        width: `${props.size}px`,
      }}
    >
      <div
        style={{
          left: `${(props.size - props.width * scale()) / 2}px`,
          position: "absolute",
          top: `${(props.size - props.height * scale()) / 2}px`,
          transform: `scale(${scale()})`,
          "transform-origin": "top left",
        }}
      >
        {[
          ...(props.under ?? []).map((piece) => (
            <div
              style={{
                left: `${piece.dx}px`,
                position: "absolute",
                top: `${piece.dy}px`,
                "z-index": -1,
              }}
            >
              <Sprite
                height={piece.height}
                src={piece.src}
                width={piece.width}
                x={piece.x}
                y={piece.y}
              />
            </div>
          )),
          <Sprite
            height={props.height}
            src={props.src}
            width={props.width}
            x={props.x}
            y={props.y}
          />,
        ]}
      </div>
    </div>
  );
}
