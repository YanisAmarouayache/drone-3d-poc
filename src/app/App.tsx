import { AppProviders } from "./AppProviders";
import { SimulationCanvas } from "../features/scene/scene/SimulationCanvas";

export function App() {
  return (
    <AppProviders>
      <SimulationCanvas />
    </AppProviders>
  );
}
