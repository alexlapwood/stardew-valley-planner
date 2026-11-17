import { createSignal } from "solid-js";

import { getIconSources } from "../../../../../helpers/clothesIcons";
import { isPrismatic } from "../../../../../helpers/prismaticHats";
import { useIsVisible } from "../../../../../hooks/useIsVisible";
import { usePrismaticTime } from "../../../../../hooks/usePrismaticTime";
import SpriteCanvas from "../../../../SpriteCanvas/SpriteCanvas";

interface IProps {
  itemsImage: CanvasImageSource;
  sprite: TSpriteRect;
  thing: Pick<IInstalledEquipment, "dye" | "equipmentId" | "skin">;
}

// Clothes in a dye, or a prismatic piece in the colour of the time of the map,
// drawn from the same copies as on the map and on a sign.
export default function TintedIcon(props: IProps) {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement>();
  const isPrismaticThing = () => isPrismatic(props.thing);
  const isVisible = useIsVisible(() =>
    isPrismaticThing() ? canvas() : undefined,
  );
  const time = usePrismaticTime(() => isPrismaticThing() && isVisible());

  return (
    <SpriteCanvas
      height={props.sprite[3]}
      ref={setCanvas}
      sources={getIconSources(
        props.itemsImage,
        props.thing,
        props.sprite,
        time(),
      )}
      width={props.sprite[2]}
    />
  );
}
