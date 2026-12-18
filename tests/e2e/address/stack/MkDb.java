import java.sql.*;
public class MkDb { public static void main(String[] a) throws Exception {
  try (Connection c = DriverManager.getConnection("jdbc:hsqldb:file:" + a[0] + ";shutdown=true", "SA", "")) { c.createStatement().execute("CHECKPOINT"); }
  System.out.println("created " + a[0]); } }
