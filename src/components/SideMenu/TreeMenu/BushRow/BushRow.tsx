import cn from "clsx";

import { getBushSprite } from "../../../../helpers/bushes";
import { getSeasonName, seasonNames } from "../../../../helpers/date";
import { toIconLook } from "../../../../helpers/iconFit";
import BigText from "../../../BigText/BigText";
import PanelIcon from "../../PanelIcon/PanelIcon";
import { bushRow } from "../../treeRows";

interface IProps {
  date: number;
  isHidden?: boolean;
  selectBush: () => void;
  selectedItem?: ISelectedItem;
}

const getMediumBushLook = (season: string) =>
  toIconLook("bushes", getBushSprite({ size: "medium" }, season).rect);

const mediumBushLooks = seasonNames.map(getMediumBushLook);

export default function BushRow(props: IProps) {
  return (
    <div classList={{ hidden: props.isHidden === true }}>
      <div
        class={cn("sdv-list-item", "flex-horizontal", {
          selected: props.selectedItem?.type === "bush",
        })}
        data-testid={`tree--${bushRow.key}`}
        onClick={() => {
          props.selectBush();
        }}
      >
        <div class="sdv-list-item-icon">
          <PanelIcon
            look={getMediumBushLook(getSeasonName(props.date))}
            looks={mediumBushLooks}
          />
        </div>
        <div class="TreeMenuItem--name flex">
          <BigText>{bushRow.name}</BigText>
        </div>
      </div>
    </div>
  );
}
