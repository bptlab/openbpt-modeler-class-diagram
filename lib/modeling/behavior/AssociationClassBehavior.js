import CommandInterceptor from "diagram-js/lib/command/CommandInterceptor";
import { ASSOCIATION_TYPES, MODELER_PREFIX } from "../../util/constants";
import {
  getAssociationClassConnections,
  isAssociationClassConnection,
} from "../AssociationClassUtil";

/**
 * Keeps association class connections consistent with their association:
 * - They stay attached to the association's midpoint when the association changes.
 * - They are removed when the association becomes a generalization.
 *
 * All changes are executed within the triggering command, so they are undone together with it.
 */
export default class AssociationClassBehavior extends CommandInterceptor {
  constructor(eventBus, modeling) {
    super(eventBus);

    // Re-layout association class connections when their association changes
    this.postExecute(
      [
        "connection.layout",
        "connection.updateWaypoints",
        "connection.move",
        "connection.reconnect",
      ],
      function (event) {
        const connection = event.context.connection;

        if (connection.type !== `${MODELER_PREFIX}:Association`) {
          return;
        }

        getAssociationClassConnections(connection).forEach(
          function (associationClassConnection) {
            modeling.layoutConnection(associationClassConnection);
          },
        );
      },
    );

    // Moving or editing an association class connection directly (e.g., together with a
    // selection, or by dragging its segments) must not detach it from the association's midpoint.
    // The layouter re-attaches it while keeping user-defined bendpoints.
    this.postExecute(
      ["connection.move", "connection.updateWaypoints"],
      function (event) {
        const connection = event.context.connection;

        if (isAssociationClassConnection(connection)) {
          modeling.layoutConnection(connection);
        }
      },
    );

    // Generalizations cannot have association classes
    this.postExecute("element.updateProperties", function (event) {
      const { element, properties } = event.context;

      if (
        element.type === `${MODELER_PREFIX}:Association` &&
        properties.associationType === ASSOCIATION_TYPES.GENERALIZATION
      ) {
        getAssociationClassConnections(element).forEach(
          function (associationClassConnection) {
            modeling.removeConnection(associationClassConnection);
          },
        );
      }
    });
  }
}

AssociationClassBehavior.$inject = ["eventBus", "modeling"];
