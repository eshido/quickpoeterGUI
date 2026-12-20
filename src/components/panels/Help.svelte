<script lang="ts">
  const keys: [string, string][] = [
    ['Поставить или снять ударение', "Ctrl + '"],
    ['Рифма к слову под курсором', 'Ctrl + R'],
    ['Подсветка: ударения / ассонансы / нет', 'Ctrl + 1 / 2 / 3'],
    ['Сменить тему', 'Ctrl + Shift + D'],
    ['Меню стилей', 'Ctrl + Shift + P'],
    ['Сохранить', 'Ctrl + S'],
    ['Новый стих', 'Ctrl + N'],
    ['Экспорт', 'Ctrl + E'],
    ['Учебник: открыть / закрыть', 'F1'],
    ['Текст стиха крупнее / мельче / как в стиле', 'Ctrl + = / − / 0'],
    ['Размер текста колесом мыши', 'Ctrl + колесо'],
    ['Отменить / повторить', 'Ctrl + Z / Ctrl + Y']
  ];
</script>

<div class="sec-h"><span>Горячие клавиши</span></div>
{#each keys as [what, key]}<div class="list-row"><span>{what}</span><span class="kbd">{key}</span></div>{/each}

<div class="sec-h"><span>Советы</span></div>
<div class="def-row"><div class="col"><b>Ударение вручную</b><span class="muted">Поставьте курсор после нужной гласной и нажмите Ctrl+'. Знак ударения сохраняется в файле и учитывается в анализе.</span></div></div>
<div class="def-row"><div class="col"><b>Омографы</b><span class="muted">«За́мок» и «замо́к» словарь не различает по смыслу. Если ударение неверное — кликните нужную гласную в блоке «Слово» справа.</span></div></div>
<div class="def-row"><div class="col"><b>Название файла</b><span class="muted">Двойной клик по названию в верхней панели — переименовать.</span></div></div>
<div class="def-row"><div class="col"><b>Где лежат стихи</b><span class="muted">Обычные файлы .md и .txt в папке библиотеки (Настройки). Их можно открыть любым редактором.</span></div></div>

<div class="sec-h"><span>О программе</span></div>
<div class="def-row"><div class="col"><span class="muted">Quickpoeter 2. Основано на Quickpoeter Андрея Ситникова (sitandr): ядро поиска рифм и словарь ударений Зализняка. Лицензия GPL-3.0.</span></div></div>
