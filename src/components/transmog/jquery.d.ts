/** jQuery only feeds Wowhead's model viewer, which takes it as a global; nothing here calls it typed. */
declare module "jquery" {
  const jQuery: unknown;
  export default jQuery;
}
