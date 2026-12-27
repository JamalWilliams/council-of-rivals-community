-- Use the same checks on a clean replay and on an upgraded database.
do $checks$
declare
  role_name text;
  resource text;
  action text;
  reviewer oid := 'cor.match_logic_blocks(extensions.vector,double precision,integer,uuid)'::regprocedure;
begin
  foreach role_name in array array['anon','authenticated','cor_reviewer'] loop
    if has_schema_privilege(role_name,'cor','USAGE') <> (role_name='cor_reviewer')
      or has_schema_privilege(role_name,'cor','CREATE')
      or has_function_privilege(role_name,reviewer,'EXECUTE') <> (role_name='cor_reviewer')
    then raise exception 'Unexpected schema or RPC access for %', role_name; end if;
    foreach resource in array array['cor.experts','cor.logic_blocks','cor.raw_archives'] loop
      if not (select relrowsecurity from pg_class where oid=resource::regclass)
        or has_table_privilege(role_name,resource,'SELECT') <>
           (role_name='cor_reviewer' and resource <> 'cor.raw_archives')
      then raise exception 'Unexpected read access or RLS for % on %', role_name,resource; end if;
      foreach action in array array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(role_name,resource,action)
        then raise exception 'Unexpected % privilege for % on %',action,role_name,resource; end if;
      end loop;
    end loop;
  end loop;
  if (select prosecdef from pg_proc where oid=reviewer)
    or not has_function_privilege('service_role',reviewer,'EXECUTE')
    or not pg_has_role('authenticator','cor_reviewer','MEMBER')
  then raise exception 'Unexpected RPC or role configuration'; end if;
end $checks$;
