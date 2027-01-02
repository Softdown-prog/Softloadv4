# Casos próprios de migração para Bootstrap 5

São arquivos sintéticos escritos para o Softload. Eles são lidos, não publicados
no Blogger nem renderizados como HTML pelo diagnóstico.

| Entrada | Contrato para a futura migração |
| --- | --- |
| Menu e modal | Identificar os gatilhos e alvos oficiais e preservar seus IDs e atributos de acessibilidade. |
| Widgets e expressões | Preservar seções, IDs, tipos, configurações e expressões do Blogger. |
| Personalizações | Sinalizar scripts e o gatilho não reconhecido. Não reescrever CSS, scripts ou convenções próprias automaticamente. |

A validação atual usa os três XMLs pela entrada real do editor. Não pressupõe
que exista conversão automática nem que esses temas sejam instaláveis no Blogger.

- `jquery-ajax-v4.xml`: referência ao jQuery, chamadas Ajax jQuery e XMLHttpRequest,
  com comentários, strings, script não executável e nome jquery-ui como
  controles negativos. A detecção é indicativa e não inspeciona arquivos externos.
