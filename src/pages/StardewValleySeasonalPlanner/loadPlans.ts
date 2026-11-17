import {
  hasDevFarmSwitch,
  parseDevFarmSwitch,
} from "../../helpers/devFarmSwitch";
import { planStore } from "../../state/farm";
import { defaultPlanName } from "../../state/plan";

// A new browser, like a headless one that takes screenshots, opens on the New
// plan page and cannot click, so in development ?farm=beach adds a plan for
// that farm and opens it in the editor.
async function addDevFarmPlan() {
  if (!import.meta.env.DEV || !hasDevFarmSwitch(window.location.search)) {
    return;
  }

  const farm = parseDevFarmSwitch(window.location.search);

  await planStore.addNewPlan(farm, defaultPlanName(farm, planStore.plans()));
  // A reload must not add the plan again.
  window.history.replaceState(null, "", window.location.pathname);
}

export async function loadPlans() {
  await planStore.start();
  await addDevFarmPlan();
}
