import { none } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";

// Public demo: no authentication on the eve HTTP routes. The default channel is
// fail-closed (401 off-localhost), so this is required for slackbar's worker to
// reach the agent. For a real deployment, replace `none()` with vercelOidc() +
// your app's auth provider. See eve docs: channels/auth.
export default eveChannel({
  auth: [none()],
});
