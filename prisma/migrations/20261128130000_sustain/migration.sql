SAVEPOINT rename_sustaining_keys;

CREATE TEMP TABLE sustaining_state_rename (
    ward_id TEXT NOT NULL,
    task_type TEXT NOT NULL,
    old_state TEXT NOT NULL,
    PRIMARY KEY (ward_id, task_type)
);

-- A ward can have both an existing sustain step and a separate custom step.
-- Preserve that distinction rather than combining their tasks and assignments.
INSERT INTO sustaining_state_rename
SELECT legacy.ward_id, legacy.task_type, legacy.state
FROM task_type_state AS legacy
WHERE legacy.state = 'calling_sustain'
  AND NOT EXISTS (
      SELECT 1 FROM task_type_state AS destination
      WHERE destination.ward_id = legacy.ward_id
        AND destination.task_type = legacy.task_type AND destination.state = 'sustain'
  );

-- Stored calling lifecycles replace the defaults. A ward may use
-- in_front_of_ward for a different purpose, such as an announcement.
INSERT INTO sustaining_state_rename
SELECT id, 'calling', 'in_front_of_ward' FROM ward
WHERE (
    NOT EXISTS (
        SELECT 1 FROM task_type_state
        WHERE ward_id = ward.id AND task_type = 'calling'
    )
    OR EXISTS (
        SELECT 1 FROM task_type_state
        WHERE ward_id = ward.id AND task_type = 'calling'
          AND state = 'in_front_of_ward'
          AND (sunday_meeting_item_type IN ('calling_sustain', 'sustain')
               OR (sunday_meeting_item_type IS NULL AND label = 'Sustain in front of ward'))
    )
)
AND NOT EXISTS (
    SELECT 1 FROM task_type_state
    WHERE ward_id = ward.id AND task_type = 'calling' AND state IN ('sustain', 'calling_sustain')
);

UPDATE task SET state = 'sustain'
WHERE (ward_id, type, state) IN (SELECT ward_id, task_type, old_state FROM sustaining_state_rename);

UPDATE task_type_state SET state = 'sustain'
WHERE (ward_id, task_type, state) IN (SELECT ward_id, task_type, old_state FROM sustaining_state_rename);

UPDATE task_type_state_assignment SET state = 'sustain'
WHERE (ward_id, task_type, state) IN (SELECT ward_id, task_type, old_state FROM sustaining_state_rename)
  AND NOT EXISTS (
      SELECT 1 FROM task_type_state_assignment AS destination
      WHERE destination.ward_id = task_type_state_assignment.ward_id
        AND destination.task_type = task_type_state_assignment.task_type AND destination.state = 'sustain'
  );

DROP TABLE sustaining_state_rename;

UPDATE sunday_meeting_item SET type = 'sustain' WHERE type = 'calling_sustain';
UPDATE task_type_state SET sunday_meeting_item_type = 'sustain'
WHERE sunday_meeting_item_type = 'calling_sustain';

RELEASE rename_sustaining_keys;
