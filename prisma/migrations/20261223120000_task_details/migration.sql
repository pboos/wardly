SAVEPOINT task_details;

ALTER TABLE task ADD COLUMN details TEXT;

CREATE TEMP TABLE welcome_key AS
SELECT ward_id, 'custom_welcome_' || lower(hex(randomblob(8))) AS replacement
FROM task_type WHERE type = 'member_welcome';

UPDATE task SET type = replacement FROM welcome_key
WHERE task.ward_id = welcome_key.ward_id AND type = 'member_welcome';
UPDATE task_type_state SET task_type = replacement FROM welcome_key
WHERE task_type_state.ward_id = welcome_key.ward_id AND task_type = 'member_welcome';
UPDATE task_type_state_assignment SET task_type = replacement FROM welcome_key
WHERE task_type_state_assignment.ward_id = welcome_key.ward_id AND task_type = 'member_welcome';
UPDATE task_type SET type = replacement FROM welcome_key
WHERE task_type.ward_id = welcome_key.ward_id AND type = 'member_welcome';
DROP TABLE welcome_key;

UPDATE task SET type = 'priesthood_aaronic',
    details = json_object(
      'kind', 'priesthood_aaronic', 'office', 'priest', 'firstConferral', json('true'),
      'ordinationYear', CAST(coalesce(
        (SELECT substr(m.date, 1, 4) FROM sunday_meeting_item i
         JOIN sunday_meeting m ON m.id = i.sunday_meeting_id WHERE i.task_id = task.id),
        substr(due_date, 1, 4),
        strftime('%Y', created_at),
        strftime('%Y', created_at / 1000, 'unixepoch'),
        strftime('%Y', 'now')
      ) AS INTEGER))
WHERE type = 'priesthood_aaronic_adult';

UPDATE OR IGNORE task_type_state_assignment SET task_type = 'priesthood_aaronic'
WHERE task_type = 'priesthood_aaronic_adult';
UPDATE OR IGNORE task_type SET type = 'priesthood_aaronic',
    name = CASE WHEN name = 'Aaronic Priesthood (Adult)' THEN 'Aaronic Priesthood' ELSE name END
WHERE type = 'priesthood_aaronic_adult';
UPDATE OR IGNORE task_type_state SET task_type = 'priesthood_aaronic'
WHERE task_type = 'priesthood_aaronic_adult';

RELEASE task_details;
