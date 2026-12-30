-- Aos 5 minutos de cada hora, das 7h às 18h em São Paulo (UTC-3).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('tem-dose', '5 10-21 * * *', $$
  select net.http_post(url := c.site || '/api/enviar', headers := jsonb_build_object('content-type','application/json','x-segredo', c.segredo), body := '{}'::jsonb, timeout_milliseconds := 55000)
  from tem_dose.config c where c.site is not null and exists (select 1 from tem_dose.avisos) $$);
