<?php

return [
    // Obecné HTTP chyby, používá je App\Exceptions\ApiExceptionRenderer
    'bad_request' => 'Požadavek se nepodařilo zpracovat. Zkontrolujte zadané údaje a zkuste to znovu.',
    'unauthenticated' => 'Nejste přihlášeni nebo vaše relace vypršela. Přihlaste se prosím znovu.',
    'forbidden' => 'K provedení této akce nemáte oprávnění.',
    'not_found' => 'Požadovaná položka nebyla nalezena. Mohla být smazána, nebo k ní již nemáte přístup.',
    'method_not_allowed' => 'Tuto akci server nepodporuje.',
    'request_timeout' => 'Server neodpověděl včas. Zkuste to prosím znovu.',
    'conflict' => 'Data se mezitím změnila. Obnovte prosím stránku a zkuste to znovu.',
    'payload_too_large' => 'Odeslaná data jsou příliš velká.',
    'session_expired' => 'Platnost relace se serverem vypršela. Obnovte prosím stránku a zkuste to znovu.',
    'unprocessable' => 'Zadané údaje nejsou platné. Zkontrolujte prosím formulář.',
    'too_many_requests' => 'Příliš mnoho požadavků v krátkém čase. Chvíli počkejte a zkuste to znovu.',
    'too_many_requests_seconds' => '{1} Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za 1 sekundu.|[2,4] Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za :count sekundy.|[5,*] Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za :count sekund.',
    'too_many_requests_minutes' => '{1} Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za 1 minutu.|[2,4] Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za :count minuty.|[5,*] Příliš mnoho požadavků v krátkém čase. Zkuste to znovu za :count minut.',
    'server_error' => 'Na serveru došlo k neočekávané chybě. Zkuste to prosím později. Pokud problém přetrvává, kontaktujte administrátora.',
    'service_unavailable' => 'Služba je dočasně nedostupná, pravděpodobně kvůli údržbě. Zkuste to prosím za pár minut.',
    'generic' => 'Něco se pokazilo. Zkuste to prosím později.',

    // Middleware pro přístup
    'insufficient_permission' => 'Váš účet nemá oprávnění potřebné pro tuto akci.',
    'insufficient_role' => 'Role vašeho účtu tuto akci nepovoluje.',
];
