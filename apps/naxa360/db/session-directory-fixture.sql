-- CI fixtures only. No real credentials or data.
create role n360_session_ci login password 'disposable-ci-only';
grant n360_session_reader to n360_session_ci;
insert into naxa360_ref.identity_session values
 ('alice','s-a','A','phone',true,'2026-12-07'),
 ('bob','s-b','B','phone',true,'2026-12-07'),
 ('alice','s-exp','A','phone',true,'2026-12-05');
