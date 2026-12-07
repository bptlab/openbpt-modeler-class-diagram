import { getBusinessObject, isAny } from "../util/Util";
import { MODELER_PREFIX } from "../util/constants";

export function getLabel(element, labelAttribute = null) {
  const businessObject = getBusinessObject(element);
  const attr = labelAttribute || getLabelAttribute(element);
  if (attr) {
    return businessObject[attr] || "";
  }
}

// CustomModelerTodo: Usually, the label attribute should be 'name' for standard elements.
// However, if you want a different attribute to serve as the label, specify that here.
export function getLabelAttribute(element) {
  const businessObject = getBusinessObject(element);
  if (element.labelAttribute) {
    return element.labelAttribute;
  } else if (businessObject.labelAttribute) {
    return businessObject.labelAttribute;
  } else if (isAny(businessObject, [`${MODELER_PREFIX}:Class`])) {
    return "name";
  }
}

export function setLabel(element, text, labelAttribute = null) {
  const businessObject = getBusinessObject(element);
  const attr = labelAttribute || getLabelAttribute(element);
  if (attr) {
    // `undefined` removes the attribute (e.g., on undo of a first edit)
    businessObject.set(attr, text);
  }
  return element;
}

export function isLabel(element) {
  return element && !!element.labelTarget;
}

// Returns true if there exists an external label for the given element
export function existsExternalLabel(element) {
  return isLabel(element.label);
}

// Returns the external label of the given element that shows the given attribute.
// Associations have several labels, so `element.label` (the first one) is not enough.
export function getExternalLabel(element, labelAttribute) {
  if (!labelAttribute) {
    return;
  }

  return (element.labels || []).find(
    (label) => label.labelAttribute === labelAttribute,
  );
}

// Returns true if labels for that type of element are external
// CustomModelerTodo: Modify this function to return true for elements that
// require external labels.
export function requiresExternalLabel(element) {
  const businessObject = getBusinessObject(element);
  return isAny(businessObject, [`${MODELER_PREFIX}:Association`]);
}

export function buildAssociationLabelId(associationId, labelAttribute) {
  return associationId + "_label_" + labelAttribute;
}

export const DEFAULT_LABEL_SIZE = {
  width: 90,
  height: 20,
};

const FLOW_LABEL_INDENT = 15;

export function getExternalLabelMid(element) {
  if (element.waypoints) {
    return getFlowLabelPosition(element.waypoints);
  } else {
    return {
      x: element.x + element.width / 2,
      y: element.y + element.height + DEFAULT_LABEL_SIZE.height / 2,
    };
  }
}

// Returns the DI labels (stored positions) of the given DI element: one per external label,
// each tagged with the attribute its label shows.
export function getDiLabels(di) {
  return (di && di.get("label")) || [];
}

// Returns the DI label for the external label that shows the given attribute
export function getDiLabel(di, labelAttribute) {
  return getDiLabels(di).find(
    (diLabel) => diLabel.labelAttribute === labelAttribute,
  );
}

function getFlowLabelPosition(waypoints) {
  // get the waypoints mid
  const mid = waypoints.length / 2 - 1;

  const first = waypoints[Math.floor(mid)];
  const second = waypoints[Math.ceil(mid + 0.01)];

  // get position
  const position = getWaypointsMid(waypoints);

  // calculate angle
  const angle = Math.atan((second.y - first.y) / (second.x - first.x));

  let x = position.x;
  let y = position.y;

  if (Math.abs(angle) < Math.PI / 2) {
    y -= FLOW_LABEL_INDENT;
  } else {
    x += FLOW_LABEL_INDENT;
  }

  return { x: x, y: y };
}

function getWaypointsMid(waypoints) {
  const mid = waypoints.length / 2 - 1;

  const first = waypoints[Math.floor(mid)];
  const second = waypoints[Math.ceil(mid + 0.01)];

  return {
    x: first.x + (second.x - first.x) / 2,
    y: first.y + (second.y - first.y) / 2,
  };
}
