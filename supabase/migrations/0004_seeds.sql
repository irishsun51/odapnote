insert into allowed_emails values ('irishsun51@gmail.com');

insert into workbooks (name, course_node_id)
select '쎈 공통수학1', id from curriculum_nodes where level='course' and name='공통수학1';
