import { type Accessor, createEffect, Show } from "solid-js";

import { placeTooltip, TooltipBox } from "../../Tooltip/Tooltip";
import type { IPlanNotice } from "../Farm.notice";

interface IProps {
  id: string;
  notice?: IPlanNotice;
  view: Accessor<HTMLElement | undefined>;
  zoom: number;
}

// The notice is above the tile under the cursor, so that it does not hide the
// footprint, and it stays in the part of the farm that the view shows.
function placeNotice(
  notice: HTMLElement,
  view: HTMLElement,
  { x, y }: IFarmTile,
  zoom: number,
) {
  const tile = 16 * zoom;

  placeTooltip(
    notice,
    { height: tile, width: tile, x: x * tile, y: y * tile },
    {
      height: view.clientHeight,
      width: view.clientWidth,
      x: view.scrollLeft,
      y: view.scrollTop,
    },
  );
}

export default function FarmNotice(props: IProps) {
  let noticeRef: HTMLDivElement | undefined;

  createEffect(() => {
    const notice = props.notice;
    const view = props.view();

    if (notice !== undefined && noticeRef !== undefined && view !== undefined) {
      placeNotice(noticeRef, view, notice.tile, props.zoom);
    }
  });

  return (
    <Show when={props.notice}>
      {(notice) => (
        <TooltipBox
          id={props.id}
          lines={notice().lines}
          ref={noticeRef}
          testId="farm-notice"
        />
      )}
    </Show>
  );
}
