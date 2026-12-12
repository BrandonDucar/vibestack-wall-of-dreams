import { Layer, ManagedRuntime } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { greeter } from "./greeter.vibe";
import { WallOfDreams } from "./WallOfDreams.tsx";
import { wall } from "./wall.vibe";
import "./main.css";

const storage = KeyValueStore.layerStorage(() => localStorage);
const page = location.pathname === "/example"
  ? <App runtime={ManagedRuntime.make(Layer.provide(greeter, storage))} search={location.search} />
  : <WallOfDreams runtime={ManagedRuntime.make(Layer.provide(wall, storage))} />;

createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>);
