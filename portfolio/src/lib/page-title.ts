import { site } from "@/content/site";

const SUFFIX = ` — ${site.firstName} ${site.lastName}`;

/** Search results cut a title near 60 characters, and Google shows the site name
 *  above each result from the WebSite data. So the layout's name suffix is kept
 *  only while the whole title fits. */
export function pageTitle(title: string) {
  return title.length + SUFFIX.length <= 60 ? title : { absolute: title };
}
