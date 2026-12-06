ID: pmxb4uxtomlf4
TIPO: json
MODELO PEDIDO: claude-opus-5-5
FECHA: 2026-12-06T00:58:37.116Z
INSTRUCCIONES PARA INFINALL: lee el PEDIDO de abajo y respondelo. Guarda tu respuesta en el archivo puente/respuesta.md de este repositorio, con este formato exacto: primera linea "ID: pmxb4uxtomlf4", segunda linea "=== RESPUESTA ===", y debajo SOLO el texto pedido, sin comentarios, sin comillas y sin bloques de codigo.
OJO: este pedido espera JSON puro debajo de la cabecera.

=== PEDIDO ===
Corriges la VOZ de los personajes en un texto nuevo de una historia, no la prosa. Las faltas de ortografía, las minúsculas, el desorden y la jerga son del autor y son a propósito: no los arregles.

== PERSONAJES QUE HABLAN EN EL TEXTO NUEVO ==
— german

== LO ÚLTIMO ANTES DEL TEXTO NUEVO (contexto, no se toca) ==
Hola soy german

== LÍNEAS DEL TEXTO NUEVO (número|quién|texto) ==
0|Narrador|German se queda parado en la puerta con la mochila colgando de un hombro. Nadie le contesta.
2|German|Hay alguien
4|Narrador|Espera un rato. En la sala solo hay sillas vacías y un ventilador que gira lento.
6|German|Soy el nuevo
8|Narrador|Deja la mochila en la primera silla y se sienta en la de al lado. Mira el reloj de la pared. Faltan diez minutos.
10|German|Llegue temprano parece
12|Narrador|Saca un cuaderno, lo abre en la primera hoja y escribe su nombre arriba, con letra grande. Después lo tacha y lo escribe de nuevo, más chico.
14|German|Asi esta mejor
16|Narrador|Guarda el lápiz detrás de la oreja y mira hacia la puerta.
18|German|Ya van a llegar
20|Narrador|Afuera pasa un auto y frena. Él se endereza en la silla, pero el auto sigue de largo.

AVISOS DEL CÓDIGO (revísalos primero; pueden equivocarse):
- ninguno

Por cada línea de diálogo revisa:
(a) ¿Otro personaje podría decirla igual? Si sí, no suena a quien la dice.
(b) ¿Llama a quien le habla como en TRATOS (o por su nombre, o de ninguna forma)?
(c) ¿Sabe lo que dice saber?
(d) ¿Su actitud contradice su FICHA o sus LÍNEAS REALES (el agresivo no se vuelve amable, el torpe no se vuelve elocuente)?
Reescribe SOLO las que fallen: la misma intención y los mismos hechos, más o menos el mismo largo, imitando sus LÍNEAS REALES y su HUELLA. No cambies el orden ni quién habla. No toques la narración salvo que alguien sepa algo que no puede saber. Cambia como mucho 4 líneas. Si todo está bien, no cambies nada.
Anota también los hechos nuevos importantes de este texto y quiénes estaban ahí para saberlos.

Responde solo con JSON, así:
{"cambios":[{"i":7,"falla":"trato|voz|saber|actitud|largo|muletilla","nuevo":"el texto nuevo de la línea, sin el Nombre: del principio"}],"hechos_nuevos":[{"hecho":"N perdió la llave","saben":["Uzi","N"]}]}