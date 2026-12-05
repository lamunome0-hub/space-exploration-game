// Nova Drift — cargo and credits.
// One job: what the ship carries, what it is worth, and what stations
// charge for fuel and repairs. Survey data sells when you dock.

import { ARTIFACT_VALUE, FUEL_PRICE, REPAIR_PRICE, SURVEY_VALUE } from './config.js';

export function createCargo() {
  return { he3: 0, ti: 0, xc: 0, credits: 150 };
}

// Cargo value in credits: He-3 is fuel stock, titanium is hull stock,
// xenocrystals are the rare find. Shown in the HUD as the resource figure.
export function cargoValue(cargo) {
  return cargo.he3 * 2 + cargo.ti * 3 + cargo.xc * 12;
}

export function totalWealth(cargo) {
  return cargo.credits + cargoValue(cargo);
}

export function collectYields(cargo, yields) {
  cargo.he3 += yields.he3 || 0;
  cargo.ti += yields.ti || 0;
  cargo.xc += yields.xc || 0;
}

export function surveyPayout(cargo, isRelic) {
  const pay = isRelic ? ARTIFACT_VALUE : SURVEY_VALUE;
  cargo.credits += pay;
  return pay;
}

// Fuel bought at a station: returns units actually bought.
export function buyFuel(cargo, ship, wanted) {
  const room = Math.max(0, 100 - ship.fuel);
  const affordable = Math.floor(cargo.credits / FUEL_PRICE);
  const units = Math.min(wanted, room, affordable);
  if (units <= 0) return 0;
  ship.fuel += units;
  cargo.credits -= units * FUEL_PRICE;
  return units;
}

// Hull repaired at a station: returns points actually repaired.
export function buyRepair(cargo, ship, wanted) {
  const room = Math.max(0, 100 - ship.hull);
  const affordable = Math.floor(cargo.credits / REPAIR_PRICE);
  const points = Math.min(wanted, room, affordable);
  if (points <= 0) return 0;
  ship.hull += points;
  cargo.credits -= points * REPAIR_PRICE;
  return points;
}
