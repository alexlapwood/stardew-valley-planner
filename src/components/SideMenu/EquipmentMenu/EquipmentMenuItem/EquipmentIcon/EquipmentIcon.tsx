import { Show } from "solid-js";

import { items } from "../../../../../data/game/items.json";
import { atlasSprite } from "../../../../../helpers/atlas";
import { getSeasonName } from "../../../../../helpers/date";
import { getFurnitureLook } from "../../../../../helpers/furniture";
import FitSprite from "../../../../FitSprite/FitSprite";
import Sprite from "../../../../Sprite/Sprite";

// turn is the turn of the thing in hand, on the row of its own skin.
interface IProps {
  date: number;
  equipmentId: string;
  skin: IItemSkin;
  skinKey: string;
  turn?: number;
}

const iconSize = 16;

function getScaledBox([, , width, height]: TSpriteRect) {
  const scale = Math.min(1, iconSize / Math.max(width, height));

  return {
    height: `${iconSize}px`,
    transform: `scale(${scale})`,
    "transform-origin": "top center",
    "white-space": "nowrap",
    width: `${iconSize}px`,
  };
}

// A piece of furniture can be many tiles wide, so it shrinks to fit the icon
// box, as a building does. The row of a thing that is turned in hand, such
// as a mannequin, shows the look that goes on the farm. A Prismatic hat
// changes colour as in the game menu.
export default function EquipmentIcon(props: IProps) {
  const look = () =>
    props.turn === undefined
      ? undefined
      : getFurnitureLook({
          equipmentId: props.equipmentId,
          skin: props.skinKey,
          turn: props.turn,
        });
  const rect = () =>
    look()?.sprite ??
    props.skin.spritesBySeason?.[getSeasonName(props.date)] ??
    props.skin.icon;

  return (
    <Show
      fallback={
        <div style={getScaledBox(rect())}>
          <Sprite
            {...atlasSprite("items", rect())}
            prismatic={props.skin.prismatic}
          />
        </div>
      }
      when={items[props.equipmentId].kind === "furniture"}
    >
      <FitSprite
        {...atlasSprite("items", rect())}
        flipped={look()?.flipped}
        size={iconSize}
      />
    </Show>
  );
}
