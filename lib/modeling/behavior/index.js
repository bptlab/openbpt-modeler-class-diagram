import AdaptiveLabelPositioningBehavior from "./AdaptiveLabelPositioningBehavior";
import ClassSizeBehavior from "./ClassSizeBehavior";
import LabelBehavior from "./LabelBehavior";

export default {
  __init__: [
    "adaptiveLabelPositioningBehavior",
    "classSizeBehavior",
    "labelBehavior",
  ],
  adaptiveLabelPositioningBehavior: ["type", AdaptiveLabelPositioningBehavior],
  classSizeBehavior: ["type", ClassSizeBehavior],
  labelBehavior: ["type", LabelBehavior],
};
