-- It was never a phone number. It is a random id each browser makes for itself.
ALTER TABLE likes RENAME COLUMN phone TO device_id;
