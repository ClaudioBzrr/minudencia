import { BrowserRouter } from "react-router-dom";
import { DemoProvider } from "@/contexts/demo-context";
import { I18nProvider } from "@/i18n";
import { AppRoutes } from "@/routes";

export function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
        <DemoProvider>
          <AppRoutes />
        </DemoProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}
