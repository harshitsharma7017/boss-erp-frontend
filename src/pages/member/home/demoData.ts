// shortcut: dummy data, no water API yet; replace when it exists
// Everything on member Home that does not come from GET /members/me/dashboard lives here and nowhere else.

export interface DemoHome {
  water: { targetMl: number; glassMl: number };
}

export const DEMO_HOME: DemoHome = {
  water: { targetMl: 3000, glassMl: 250 },
};
