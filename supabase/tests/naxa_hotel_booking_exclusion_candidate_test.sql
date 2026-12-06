BEGIN;
INSERT INTO hotel_booking_candidate.rooms VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000021'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000021');
DO $$
DECLARE o uuid := '00000000-0000-4000-8000-000000000001'; other_o uuid := '00000000-0000-4000-8000-000000000002'; s uuid := '00000000-0000-4000-8000-000000000011'; r uuid := '00000000-0000-4000-8000-000000000021';
BEGIN
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,r,'2027-01-01','2027-01-03','confirmed');
 BEGIN
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,r,'2027-01-02','2027-01-04','confirmed');
 RAISE EXCEPTION 'OVERLAP_NOT_REJECTED'; EXCEPTION WHEN exclusion_violation THEN NULL; END;
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,r,'2027-01-03','2027-01-04','confirmed');
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),other_o,s,r,'2027-01-02','2027-01-04','confirmed');
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,r,'2027-01-02','2027-01-03','cancelled');
 BEGIN
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,r,'2027-01-04','2027-01-04','confirmed');
 RAISE EXCEPTION 'EMPTY_PERIOD_NOT_REJECTED'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 INSERT INTO hotel_booking_candidate.reservations VALUES(gen_random_uuid(),o,s,'00000000-0000-4000-8000-000000000099','2027-01-04','2027-01-05','confirmed');
 RAISE EXCEPTION 'UNKNOWN_ROOM_NOT_REJECTED'; EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 IF (SELECT count(*) FROM hotel_booking_candidate.reservations) <> 4 THEN RAISE EXCEPTION 'UNEXPECTED_ROW_COUNT'; END IF;
END $$;
ROLLBACK;
