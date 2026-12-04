import type { BotFeature } from "presentation-bot-kit/feature";

import { BotAdCommand } from "./bot/BotAdCommand";

const feature: BotFeature = {
  chatInput: [BotAdCommand],
};

export default feature;
