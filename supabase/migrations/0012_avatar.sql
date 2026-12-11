-- Profile picture shown in the app's sidebar: a small square PNG/JPEG data URL
-- (cropped and resized in the browser).
alter table public.profiles
  add column if not exists avatar text
    check (avatar is null or (
      (avatar like 'data:image/png;base64,%' or avatar like 'data:image/jpeg;base64,%')
      and length(avatar) <= 120000
    ));
