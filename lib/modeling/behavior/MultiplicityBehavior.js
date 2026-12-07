import { assign } from "min-dash";
import CommandInterceptor from "diagram-js/lib/command/CommandInterceptor";
import { isLabel } from "diagram-js/lib/util/ModelUtil";
import { getBusinessObject } from "../../util/Util";
import { MODELER_PREFIX } from "../../util/constants";
import { getLabelAttribute } from "../LabelUtil";
import {
  DEFAULT_MULTIPLICITY,
  getMultiplicityChanges,
  isMultiplicityAttribute,
  normalizeMultiplicities,
} from "../MultiplicityUtil";

const LOW_PRIORITY = 500;

/**
 * Keeps the multiplicities of associations consistent (see MultiplicityUtil).
 *
 * All changes go through the command stack, so that they are undone and redone together
 * with the change that caused them. The labels showing the multiplicities are handled by the
 * LabelBehavior.
 */
export default class MultiplicityBehavior extends CommandInterceptor {
  constructor(eventBus, modeling) {
    super(eventBus);

    const associationType = `${MODELER_PREFIX}:Association`;

    // Changing the association type adds or removes the multiplicities as part of the same update.
    // Changing the properties of the command (instead of executing another command) keeps them
    // in the update on redo, too.
    this.preExecute("element.updateProperties", function (event) {
      const context = event.context;
      const { element, properties } = context;

      if (
        element.type !== associationType ||
        !("associationType" in properties)
      ) {
        return;
      }

      // Explicitly given multiplicities take precedence
      context.properties = assign(
        {},
        getMultiplicityChanges(
          element.businessObject,
          properties.associationType,
        ),
        properties,
      );
    });

    // Removing a multiplicity label resets the multiplicity to the default.
    // The label stays removed until the association type changes to generalization and back.
    this.postExecute("shape.delete", function (event) {
      const context = event.context;
      const { shape, labelTarget } = context;
      const hints = context.hints || {};

      // Ignore labels that are removed on purpose (e.g., because the multiplicity was cleared
      // or the association became a generalization) or together with their association
      if (
        !labelTarget ||
        labelTarget.type !== associationType ||
        hints.unsetLabel === false ||
        hints.nested
      ) {
        return;
      }

      const labelAttribute = getLabelAttribute(shape);

      if (
        isMultiplicityAttribute(labelAttribute) &&
        getBusinessObject(labelTarget).get(labelAttribute) !==
          DEFAULT_MULTIPLICITY
      ) {
        modeling.updateProperties(labelTarget, {
          [labelAttribute]: DEFAULT_MULTIPLICITY,
        });
      }
    });

    // Pasted associations are created first and receive the copied properties afterwards,
    // e.g., the association type. Apply the multiplicity rules once everything is copied.
    eventBus.on("copyPaste.pasteElement", LOW_PRIORITY, function (context) {
      const descriptor = context.descriptor;

      if (descriptor.type === associationType && !isLabel(descriptor)) {
        normalizeMultiplicities(descriptor.businessObject);
      }
    });
  }
}

MultiplicityBehavior.$inject = ["eventBus", "modeling"];
