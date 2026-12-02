import { getMid, asTRBL } from "diagram-js/lib/layout/LayoutUtil";
import {
  findFreePosition,
  generateGetNextPosition,
  getConnectedDistance,
} from "diagram-js/lib/features/auto-place/AutoPlaceUtil";
import { isConnection } from "diagram-js/lib/util/ModelUtil";
import { MODELER_PREFIX } from "../util/constants";

const ASSOCIATION_CLASS_DISTANCE = 60;
const ASSOCIATION_CLASS_MARGIN = 20;
const ASSOCIATION_CLASS_PLACEMENT_ATTEMPTS = 5;

export function getNewShapePosition(source, element, elementRegistry) {
  if (element.type === `${MODELER_PREFIX}:Class`) {
    // Association classes are appended to associations
    if (isConnection(source)) {
      return getAssociationClassPosition(source, element, elementRegistry);
    }

    return getFlowNodePosition(source, element);
  }
}

/**
 * Place an association class next to the middle of its association: below a horizontal
 * middle segment, left of a vertical one (the association's name label sits on the other side).
 * If that position is occupied, try the other side and increasing distances.
 */
export function getAssociationClassPosition(
  association,
  element,
  elementRegistry,
) {
  const associationMid = getMid(association);
  const { start, end } = getMiddleSegment(association.waypoints);
  const isHorizontal = Math.abs(end.x - start.x) >= Math.abs(end.y - start.y);

  const directions = isHorizontal
    ? [
        { x: 0, y: 1 },
        { x: 0, y: -1 },
      ]
    : [
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ];
  const extent = isHorizontal ? element.height : element.width;

  // all shapes (including labels) except for the root element
  const shapes = elementRegistry.filter(
    (shape) => shape.parent && !isConnection(shape),
  );

  let firstPosition;

  for (
    let attempt = 0;
    attempt < ASSOCIATION_CLASS_PLACEMENT_ATTEMPTS;
    attempt++
  ) {
    const distance =
      ASSOCIATION_CLASS_DISTANCE +
      attempt * (extent + ASSOCIATION_CLASS_MARGIN);

    for (const direction of directions) {
      const position = {
        x: associationMid.x + direction.x * (distance + element.width / 2),
        y: associationMid.y + direction.y * (distance + element.height / 2),
      };

      firstPosition = firstPosition || position;

      if (!isOccupied(position, element, shapes)) {
        return position;
      }
    }
  }

  return firstPosition;
}

function isOccupied(position, element, shapes) {
  const left = position.x - element.width / 2 - ASSOCIATION_CLASS_MARGIN;
  const right = position.x + element.width / 2 + ASSOCIATION_CLASS_MARGIN;
  const top = position.y - element.height / 2 - ASSOCIATION_CLASS_MARGIN;
  const bottom = position.y + element.height / 2 + ASSOCIATION_CLASS_MARGIN;

  return shapes.some(
    (shape) =>
      shape.x < right &&
      shape.x + shape.width > left &&
      shape.y < bottom &&
      shape.y + shape.height > top,
  );
}

// Returns the segment that contains the midpoint (by length) of the given waypoints
function getMiddleSegment(waypoints) {
  const lengths = waypoints
    .slice(1)
    .map((point, i) =>
      Math.hypot(point.x - waypoints[i].x, point.y - waypoints[i].y),
    );

  let remaining = lengths.reduce((sum, length) => sum + length, 0) / 2;

  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]) {
      return { start: waypoints[i], end: waypoints[i + 1] };
    }

    remaining -= lengths[i];
  }

  return {
    start: waypoints[waypoints.length - 2],
    end: waypoints[waypoints.length - 1],
  };
}

/**
 * Always try to place element right of source;
 * compute actual distance from previous nodes in flow.
 */
export function getFlowNodePosition(source, element) {
  const sourceTrbl = asTRBL(source);
  const sourceMid = getMid(source);
  const defaultHorizontalDistance = 100;

  const horizontalDistance = getConnectedDistance(source, {
    filter: function filter(connection) {
      return connection.type === `${MODELER_PREFIX}:Association`;
    },
    defaultDistance: defaultHorizontalDistance,
  });

  // CustomModelerTodo: Define the margin and minimum distance between elements.
  const margin = 30;
  const minDistance = 80;
  const orientation = "left";
  const position = {
    x: sourceTrbl.right + horizontalDistance + element.width / 2,
    // Somehow, there seems to be a vertical offset of 1px when placing an element on the same y coordinate.
    // This workaround ensures that the new element is placed exactly on the same y coordinate as the source element.
    y: sourceMid.y + getVerticalDistance(orientation, minDistance),
  };
  const nextPositionDirection = {
    y: {
      margin: margin,
      minDistance: minDistance,
    },
  };
  return findFreePosition(
    source,
    element,
    position,
    generateGetNextPosition(nextPositionDirection),
  );
}

function getVerticalDistance(orientation, minDistance) {
  if (orientation.indexOf("top") !== -1) {
    return -1 * minDistance;
  } else if (orientation.indexOf("bottom") !== -1) {
    return minDistance;
  } else {
    return 0;
  }
}
