-- Optional standalone backend setup, run once on a NEW database only.
-- The connected Lovable Cloud project already has these objects: do not rerun there.
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
 role public.app_role NOT NULL,
 UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role);
$$;
CREATE TABLE public.site_content (
 key text PRIMARY KEY,
 value jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_content TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_content TO authenticated;
GRANT ALL ON public.site_content TO service_role;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads content" ON public.site_content FOR SELECT TO anon, authenticated USING(true);
CREATE POLICY "Admins insert content" ON public.site_content FOR INSERT TO authenticated WITH CHECK(public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins update content" ON public.site_content FOR UPDATE TO authenticated USING(public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK(public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins delete content" ON public.site_content FOR DELETE TO authenticated USING(public.has_role((SELECT auth.uid()), 'admin'));
CREATE FUNCTION public.grant_approved_imba_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.email_confirmed_at IS NOT NULL AND lower(COALESCE(NEW.email,'')) IN ('sales@imbadesignandbuild.co.zw','mpofunyasha2005@gmail.com') THEN
  INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT(user_id,role) DO NOTHING;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_grant_imba_admin AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.grant_approved_imba_admin();
INSERT INTO public.user_roles(user_id,role)
 SELECT id,'admin' FROM auth.users WHERE email_confirmed_at IS NOT NULL AND lower(email) IN ('sales@imbadesignandbuild.co.zw','mpofunyasha2005@gmail.com')
 ON CONFLICT(user_id,role) DO NOTHING;
-- No anonymous role writes and no public storage bucket are needed.
