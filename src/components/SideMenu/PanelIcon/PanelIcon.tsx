import { children, createMemo, For, type JSX, Show } from "solid-js";

import { atlasSprite } from "../../../helpers/atlas";
import {
  getIconFit,
  iconSlotSize,
  type IIconLook,
} from "../../../helpers/iconFit";
import { readAtlasAlpha } from "../../../state/atlasAlpha";
import Sprite from "../../Sprite/Sprite";

// looks are all the looks that the row can show. children draw the look in
// place of its layers, at the size of the look. The game draws a flipped look
// as its sprite mirrored (SV › Furniture.draw).
interface IProps {
  children?: JSX.Element;
  flipped?: boolean;
  look: IIconLook;
  looks?: readonly IIconLook[];
}

export default function PanelIcon(props: IProps) {
  const drawn = children(() => props.children);
  const fit = createMemo(() =>
    getIconFit(props.looks ?? [], props.look, readAtlasAlpha),
  );

  return (
    <div
      class="PanelIcon"
      style={{
        height: `${iconSlotSize}px`,
        overflow: "hidden",
        position: "relative",
        transform: props.flipped === true ? "scaleX(-1)" : undefined,
        width: `${iconSlotSize}px`,
      }}
    >
      <div
        style={{
          left: `${fit().left}px`,
          position: "absolute",
          top: `${fit().top}px`,
          transform: `scale(${fit().scale})`,
          "transform-origin": "top left",
        }}
      >
        <Show
          fallback={
            <For each={props.look.layers}>
              {({ atlas, dx, dy, rect }) => (
                <div
                  style={{
                    left: `${dx}px`,
                    position: "absolute",
                    top: `${dy}px`,
                  }}
                >
                  <Sprite {...atlasSprite(atlas, rect)} />
                </div>
              )}
            </For>
          }
          when={drawn()}
        >
          {drawn()}
        </Show>
      </div>
    </div>
  );
}
