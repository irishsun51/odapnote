create or replace function taxonomy_for_course(course_name text) returns text
language sql stable security definer as $$
  with course as (select id from curriculum_nodes where level='course' and name=course_name),
  big as (select id, name, sort from curriculum_nodes where parent_id=(select id from course)),
  mid as (select m.id, m.name, m.sort, b.sort bsort
          from curriculum_nodes m join big b on m.parent_id=b.id)
  select string_agg(line, e'\n' order by ord) from (
    select '# '||name as line, sort*100000 as ord from big
    union all
    select '## '||name, bsort*100000+sort*100 from mid
    union all
    select '- '||f.name, m.bsort*100000+m.sort*100+f.sort+1
    from curriculum_nodes f join mid m on f.parent_id=m.id
  ) t
$$;
