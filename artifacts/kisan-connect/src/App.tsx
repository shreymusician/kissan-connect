import { useMe } from "@workspace/api-client-react";
import { Redirect, Route, Switch, useLocation } from "wouter";
import { AppLayout } from "./components/AppLayout";
import { Failed, Loading } from "./components/ui";
import { AgriNews } from "./pages/AgriNews";
import { AIAssistant } from "./pages/AIAssistant";
import { Auth } from "./pages/Auth";
import { Community } from "./pages/Community";
import { Dashboard } from "./pages/Dashboard";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";
import { Prices } from "./pages/Prices";
import { Profile } from "./pages/Profile";
import { Schemes } from "./pages/Schemes";

/** Everything under /app needs a signed-in farmer. */
function Member() {
  const me = useMe();
  if (me.isError) return <div className="mx-auto max-w-md p-6"><Failed retry={() => me.refetch()} /></div>;
  if (me.isPending) return <Loading />;
  const user = me.data;
  if (!user) return <Redirect to="/login" replace />;
  return (
    <AppLayout key={user.id} user={user}>
      <Switch>
        <Route path="/app"><Dashboard user={user} /></Route>
        <Route path="/app/prices"><Prices user={user} /></Route>
        <Route path="/app/schemes"><Schemes user={user} /></Route>
        <Route path="/app/community"><Community user={user} /></Route>
        <Route path="/app/assistant" component={AIAssistant} />
        <Route path="/app/news"><AgriNews user={user} /></Route>
        <Route path="/app/profile"><Profile user={user} /></Route>
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function Visitor({ mode }: { mode: "login" | "signup" }) {
  const me = useMe();
  const [location] = useLocation();
  // Someone already signed in goes straight to the app.
  if (me.data && location === "/login") return <Redirect to="/app" replace />;
  if (me.data && location === "/signup") return <Redirect to="/app" replace />;
  return <Auth mode={mode} />;
}

export function App() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/login"><Visitor mode="login" /></Route>
      <Route path="/signup"><Visitor mode="signup" /></Route>
      <Route path="/app" component={Member} />
      <Route path="/app/*" component={Member} />
      <Route><div className="p-6"><NotFound /></div></Route>
    </Switch>
  );
}
