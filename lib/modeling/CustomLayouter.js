import inherits from "inherits";
import { assign } from "min-dash";

import BaseLayouter from "diagram-js/lib/layout/BaseLayouter";
import {
  repairConnection,
  withoutRedundantPoints,
} from "diagram-js/lib/layout/ManhattanLayout";
import { getMid, getOrientation } from "diagram-js/lib/layout/LayoutUtil";

import { MODELER_PREFIX } from "../util/constants";
import { is } from "../util/Util";
import { isAssociationClassConnection } from "./AssociationClassUtil";

export default function CustomLayouter() {}

inherits(CustomLayouter, BaseLayouter);

CustomLayouter.prototype.layoutConnection = function (connection, hints) {
  if (!hints) {
    hints = {};
  }

  var source = hints.source || connection.source,
    target = hints.target || connection.target,
    waypoints = hints.waypoints || connection.waypoints,
    connectionStart = hints.connectionStart,
    connectionEnd = hints.connectionEnd;

  var manhattanOptions, updatedWaypoints;

  if (!connectionStart) {
    connectionStart = getConnectionDocking(waypoints && waypoints[0], source);
  }

  if (!connectionEnd) {
    connectionEnd = getConnectionDocking(
      waypoints && waypoints[waypoints.length - 1],
      target,
    );
  }

  // Association class connections are straight lines from the association's midpoint to the class.
  // The docking point at the class and bendpoints added by the user are kept.
  if (isAssociationClassConnection(connection)) {
    const bendpoints = waypoints ? waypoints.slice(1, -1) : [];

    return [getMid(source), ...bendpoints, connectionEnd];
  }

  if (is(connection, `${MODELER_PREFIX}:Association`)) {
    // layout all connection between flow elements h:h, except for
    if (source === target) {
      manhattanOptions = {
        preferredLayouts: getLoopPreferredLayout(source, connection),
      };
    } else {
      manhattanOptions = {
        preferredLayouts: ["h:h"],
      };
    }
  }

  if (manhattanOptions) {
    manhattanOptions = assign(manhattanOptions, hints);

    updatedWaypoints = withoutRedundantPoints(
      repairConnection(
        source,
        target,
        connectionStart,
        connectionEnd,
        waypoints,
        manhattanOptions,
      ),
    );
  }

  return updatedWaypoints || [connectionStart, connectionEnd];
};

// helpers //////////

function getConnectionDocking(point, shape) {
  return point ? point.original || point : getMid(shape);
}

function getLoopPreferredLayout(source, connection) {
  var waypoints = connection.waypoints;

  var orientation =
    waypoints && waypoints.length && getOrientation(waypoints[0], source);

  if (orientation === "top") {
    return ["t:r"];
  } else if (orientation === "right") {
    return ["r:b"];
  } else if (orientation === "left") {
    return ["l:t"];
  }

  return ["b:l"];
}
