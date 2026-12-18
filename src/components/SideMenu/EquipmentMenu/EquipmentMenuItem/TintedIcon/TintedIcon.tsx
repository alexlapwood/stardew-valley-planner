import { createMemo, createSignal } from "solid-js";

import { drawSprite } from "../../../../../helpers/atlas";
import {
  getIconPieces,
  type IIconPiece,
} from "../../../../../helpers/clothesIcons";
import { isPrismatic } from "../../../../../helpers/prismaticHats";
import { createSpriteList } from "../../../../../helpers/sprites";
import { useIsVisible } from "../../../../../hooks/useIsVisible";
import { usePrismaticTime } from "../../../../../hooks/usePrismaticTime";
import SpriteCanvas from "../../../../SpriteCanvas/SpriteCanvas";

interface IProps {
  itemsImage: CanvasImageSource;
  sprite: TSpriteRect;
  thing: Pick<IInstalledEquipment, "dye" | "equipmentId" | "skin">;
}

const isSamePiece = (a: IIconPiece, b: IIconPiece | undefined) =>
  b !== undefined &&
  a.sprite.join() === b.sprite.join() &&
  a.colour?.join() === b.colour?.join();

const isSamePieces = (a: readonly IIconPiece[], b: readonly IIconPiece[]) =>
  a.length === b.length &&
  a.every((piece, index) => isSamePiece(piece, b[index]));

// Each draw costs battery, so a prismatic frame that gives the colour that the
// icon already shows does not draw again.
export default function TintedIcon(props: IProps) {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement>();
  const isPrismaticThing = () => isPrismatic(props.thing);
  const isVisible = useIsVisible(() =>
    isPrismaticThing() ? canvas() : undefined,
  );
  const time = usePrismaticTime(() => isPrismaticThing() && isVisible());
  const pieces = createMemo(
    () => getIconPieces(props.thing, props.sprite, time()),
    undefined,
    { equals: isSamePieces },
  );
  const sprites = createMemo(() => {
    const { list, target } = createSpriteList("plan");

    pieces().forEach(({ colour, sprite }) => {
      drawSprite(target, props.itemsImage, sprite, 0, 0, colour);
    });

    return list;
  });

  return (
    <SpriteCanvas
      height={props.sprite[3]}
      ref={setCanvas}
      sprites={sprites()}
      width={props.sprite[2]}
    />
  );
}
