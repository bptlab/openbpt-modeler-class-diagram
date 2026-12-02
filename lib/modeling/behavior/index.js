import AdaptiveLabelPositioningBehavior from "./AdaptiveLabelPositioningBehavior";
import AssociationClassBehavior from "./AssociationClassBehavior";
import ClassSizeBehavior from "./ClassSizeBehavior";
import LabelBehavior from "./LabelBehavior";

export default {
  __init__: [
    "adaptiveLabelPositioningBehavior",
    "associationClassBehavior",
    "classSizeBehavior",
    "labelBehavior",
  ],
  adaptiveLabelPositioningBehavior: ["type", AdaptiveLabelPositioningBehavior],
  associationClassBehavior: ["type", AssociationClassBehavior],
  classSizeBehavior: ["type", ClassSizeBehavior],
  labelBehavior: ["type", LabelBehavior],
};
