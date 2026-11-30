import { BrowserRouter } from "react-router-dom";
import { DemoProvider } from "@/contexts/demo-context";
import { AppRoutes } from "@/routes";

export function App() {
  return (
    <BrowserRouter>
      <DemoProvider>
        <AppRoutes />
      </DemoProvider>
    </BrowserRouter>
  );
}
