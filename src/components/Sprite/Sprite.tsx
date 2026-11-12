import "./Sprite.css";

interface IProps {
  height: number;
  prismatic?: boolean;
  src: string;
  width: number;
  x: number;
  y: number;
}

// The colour of a prismatic sprite (Sprite.css) also fills its clear pixels,
// so a mask of its own pixels cuts the colour to the sprite.
export default function Sprite(props: IProps) {
  const position = () => `-${props.x}px -${props.y}px`;
  const maskImage = () =>
    props.prismatic === true ? `url(${props.src})` : undefined;
  const maskPosition = () =>
    props.prismatic === true ? position() : undefined;

  return (
    <div
      class="sprite"
      classList={{ prismatic: props.prismatic === true }}
      style={{
        "-webkit-mask-image": maskImage(),
        "-webkit-mask-position": maskPosition(),
        "background-image": `url(${props.src})`,
        "background-position": position(),
        display: "inline-block",
        height: `${props.height}px`,
        "mask-image": maskImage(),
        "mask-position": maskPosition(),
        "vertical-align": "top",
        width: `${props.width}px`,
      }}
    />
  );
}
