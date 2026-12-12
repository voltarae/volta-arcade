/* Rescue Arcade settings: pick a logo from the Media Library, and keep each color box
   and its hex field in step. */
(function ($) {
  $(function () {
    var frame;
    $('#vra-logo-pick').on('click', function (e) {
      e.preventDefault();
      if (!frame) {
        frame = wp.media({ title: $(this).data('title'), button: { text: $(this).data('button') }, library: { type: 'image' }, multiple: false });
        frame.on('select', function () {
          var a = frame.state().get('selection').first().toJSON();
          var url = (a.sizes && a.sizes.medium) ? a.sizes.medium.url : a.url;
          $('#vra-logo-id').val(a.id);
          $('#vra-logo-preview').attr('src', url).attr('alt', a.alt || '').prop('hidden', false);
          $('#vra-logo-remove').prop('hidden', false);
          if (!$('#vra-logo-alt').val() && a.alt) $('#vra-logo-alt').val(a.alt);
        });
      }
      frame.open();
    });
    $('#vra-logo-remove').on('click', function (e) {
      e.preventDefault();
      $('#vra-logo-id').val('0');
      $('#vra-logo-preview').attr('src', '').prop('hidden', true);
      $(this).prop('hidden', true);
      $('#vra-logo-pick').trigger('focus');
    });
    $('.vra-color').each(function () {
      var box = $(this).find('input[type=color]'), hex = $(this).find('input[type=text]');
      box.on('input change', function () { hex.val(box.val()); });
      hex.on('input change', function () { if (/^#[0-9a-f]{6}$/i.test(hex.val())) box.val(hex.val().toLowerCase()); });
    });
    $('input[name="vra_settings[source]"]').on('change', function () {
      $('.vra-source').prop('hidden', true);
      $('#vra-source-' + this.value).prop('hidden', false);
    });
  });
})(jQuery);
