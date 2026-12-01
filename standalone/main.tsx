import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createRouter, createHashHistory } from "@tanstack/react-router";
import { routeTree } from "../src/routeTree.gen";
import "../src/styles.css";
import { runGate } from "./gate";
import { localClient, attachBridge } from "./stubs/local-engine";
import { identityOk, installAntiTamper } from "./guard";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24 * 30,
      staleTime: 30_000,
      networkMode: "offlineFirst",
      retry: 1,
    },
    mutations: { networkMode: "offlineFirst" },
  },
});

// في النسخة المحمولة لا نرسم وسوم html/head/body داخل عنصر root (يسبب تجمّد الصفحة)
const rootOpts = (routeTree as any).options;
rootOpts.shellComponent = ({ children }: { children: React.ReactNode }) => <>{children}</>;
if (rootOpts.head) {
  const origHead = rootOpts.head;
  rootOpts.head = (ctx: any) => ({ ...origHead(ctx), links: [] });
}

const router = createRouter({
  routeTree,
  context: { queryClient },
  history: createHashHistory(),
  scrollRestoration: true,
  defaultPreload: false,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

document.documentElement.lang = "ar";
document.documentElement.dir = "rtl";

void (async () => {
  if (!identityOk()) { document.getElementById("root")!.innerHTML = "<p dir=rtl style=\"padding:40px;color:#b91c1c;font-family:Tahoma\">نسخة غير مرخّصة.</p>"; return; }
  installAntiTamper();
  const { ok, bridge } = await runGate();
  if (!ok) return;
  if (bridge) attachBridge(bridge, "fsa");
  window.masarWorkflowClient = localClient;
  const rootEl = document.getElementById("root")!;
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
})();
