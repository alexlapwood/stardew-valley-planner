import { getSeasonName } from "../../helpers/date";
import {
  getBuildingDraws,
  type IPlacedBuilding,
} from "../../helpers/defaultBuildings";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import {
  getHandItems,
  type IHandItems,
  type IItemPreview,
  previewItems,
} from "../../helpers/itemPreview";
import type { TPickRandom } from "../../helpers/randomPicker";
import type { IItemMotion } from "../../helpers/renderEquipment";
import {
  getItemDraws,
  type IItemImages,
  type TGetTreeSchedule,
} from "../../helpers/renderItems";
import type { ISortedDraw } from "../../helpers/renderSorted";
import type { ISpriteTarget } from "../../helpers/sprites";
import { getHandBuildings } from "./Farm.buildings";
import type { IBuildingPreview } from "./Farm.preview";
import type { IRegion } from "./Farm.region";

// The thing in hand: itemPreview has the tiles of a crop, a tree or an item,
// and the other fields are the things that the click puts down, as they
// show when placed. The floors and the rugs of equipment draw on the ground,
// with the floors and the rugs of the plan, and its grass draws with the
// grass of the plan.
export interface IHand extends IHandItems {
  buildings: readonly IPlacedBuilding[];
  itemPreview?: IItemPreview;
}

interface IHandState {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  highlightedRegion?: IRegion;
  pickRandom: TPickRandom;
  selectedItem?: ISelectedItem;
}

// fenceMap is of the plan with the fences in hand, which join to the fences
// of the plan. holders are the things of the plan as they show, with the
// holders that the things in hand go in.
interface IHandScene {
  date: number;
  fenceMap: string[][];
  getTreeSchedule: TGetTreeSchedule;
  holders: IFarmItems<TFarmItem[]>;
  motion: IItemMotion;
}

type THandImages = IItemImages & { buildings: CanvasImageSource };

function previewItemsOf(state: IHandState) {
  const { currentItems, date, farmMap, highlightedRegion, selectedItem } =
    state;

  return highlightedRegion === undefined || selectedItem === undefined
    ? undefined
    : previewItems({
        currentItems,
        date,
        farmMap,
        pickRandom: state.pickRandom,
        region: highlightedRegion,
        selectedItem,
      });
}

export function getHand(
  state: IHandState,
  buildingPreview: IBuildingPreview | undefined,
): IHand {
  const itemPreview = previewItemsOf(state);

  return {
    buildings: getHandBuildings(buildingPreview),
    ...getHandItems(itemPreview),
    itemPreview,
  };
}

// The things in hand sort with the things of the plan, at the depth where
// the click puts them, so the things in front of them cover them.
export function getHandDraws(
  target: ISpriteTarget,
  images: THandImages,
  hand: IHand,
  { date, fenceMap, getTreeSchedule, holders, motion }: IHandScene,
): ISortedDraw[] {
  return [
    ...[hand.crops, hand.equipment].flatMap((farmItems) =>
      getItemDraws(
        target,
        images,
        farmItems,
        date,
        getTreeSchedule,
        fenceMap,
        motion,
        holders,
      ),
    ),
    ...getBuildingDraws(
      target,
      images.buildings,
      hand.buildings,
      getSeasonName(date),
      motion,
    ),
  ];
}
