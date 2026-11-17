import cn from "clsx";
import { For } from "solid-js";

import FitSprite from "../../FitSprite/FitSprite";
import Tooltip from "../../Tooltip/Tooltip";
import { sideMenuTabs, tabIconSize, type TTabId } from "../sideMenuTabs";

interface IProps {
  currentTabId: TTabId;
  hasNoMatches: (tabId: TTabId) => boolean;
  openTab: (tabId: TTabId) => void;
}

export default function TabBar(props: IProps) {
  return (
    <div class="SideMenu--tabs" role="tablist">
      <For each={sideMenuTabs}>
        {(tab) => {
          let tabRef: HTMLDivElement | undefined;

          return (
            <>
              <div
                aria-label={tab.name}
                aria-selected={tab.id === props.currentTabId}
                class={cn("sdv-tab", {
                  "no-matches": props.hasNoMatches(tab.id),
                  selected: tab.id === props.currentTabId,
                })}
                data-testid={`${tab.id}-tab`}
                onClick={() => {
                  props.openTab(tab.id);
                }}
                ref={tabRef}
                role="tab"
              >
                <FitSprite {...tab.icon} size={tabIconSize} />
              </div>
              <Tooltip anchor={() => tabRef} lines={[{ text: tab.name }]} />
            </>
          );
        }}
      </For>
    </div>
  );
}
