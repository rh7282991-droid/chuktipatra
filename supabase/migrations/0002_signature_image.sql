-- =====================================================================
-- Signature image: a photo of the signer's handwritten signature, taken
-- with the camera (or uploaded), cleaned up in the browser into a small
-- transparent PNG and stored as a data URL. It is shown on the contract
-- page and stamped into the PDF.
-- Run this in Supabase Dashboard → SQL Editor after 0001_init.sql.
-- =====================================================================

alter table public.signatures
  add column if not exists signature_image text
    check (signature_image is null or (
      signature_image like 'data:image/png;base64,%'
      and length(signature_image) <= 300000
    ));
