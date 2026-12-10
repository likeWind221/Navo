import { Discover } from "./discover/Discover";
import { ToastProvider } from "./ui";

export function App(): React.JSX.Element {
  return <ToastProvider><Discover /></ToastProvider>;
}
