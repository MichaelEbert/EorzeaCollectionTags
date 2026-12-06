using System;
using System.Collections.Generic;
using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using MySqlConnector;

namespace EorzeaTags
{
    /// <summary>
    /// Serves as a wrapper around the SQL methods that store the actual progress.
    /// </summary>
    /// <remarks>
    /// We use a single sql connection for all sql statements in the client request.
    /// </remarks>
    public class SqlManager: IDisposable {


        private const string selectAllTagsString = "SELECT `id`, `name`, `desc`, `category` FROM tags";

        private const string itemTagSelect = @"SELECT g.gearset, g.slot, t.name as tag FROM gearTags AS gt
            INNER JOIN tags AS t ON gt.tag = t.id
            INNER JOIN gear AS g on gt.gearId = g.id
            WHERE g.gearset = ?1 AND g.slot = ?2
            AND gt.weight > 0.5;";

        private const string selectTagIdString = "SELECT id FROM tags WHERE name = ?1";

        private const string selectItemString = "SELECT id FROM gear WHERE gearset = ?1 AND slot = ?2";
        private const string addItemTagString = "INSERT INTO gearTags SELECT g.id, t.id, 1.0, ?4 FROM gear AS g CROSS JOIN tags AS t WHERE g.gearset = ?1 AND g.slot = ?2 AND t.name = ?3";
        private const string removeItemTagString = "UPDATE gearTags SET weight = 0.0, updatedBy = ?3 WHERE gearId = ?1 AND tag = ?2";
        private const string insertItemString = "INSERT INTO gear (gearset, slot) VALUES(?1,?2);";

        private const string addUserString = "INSERT INTO users (apiKey) VALUES ?1;";
        private const string selectUserString = "SELECT id FROM users WHERE apiKey = ?1;";
        private const string saveMergeString = "MERGE INTO saves with(HOLDLOCK) USING (VALUES(@col1, @col2, @accesstime)) AS source(url, savedata, accessed) ON saves.url = @col1 " +
            " WHEN MATCHED THEN UPDATE SET saveData = source.saveData, accessed = source.accessed" +
            " WHEN NOT MATCHED THEN INSERT (url, savedata, accessed) VALUES (@col1, @col2, @accesstime);";

        private MySqlConnection conn;


        /// <summary>
        /// for easier conversion to other db engines
        /// </summary>
        /// <param name="parameterName"></param>
        /// <param name="dbType"></param>
        /// <returns></returns>
        private static MySqlParameter param(string parameterName, DbType dbType)
        {
            //SqlDbType mssqlType = dbType switch
            //{
            //    DbType.Binary => SqlDbType.Binary,
            //    DbType.AnsiStringFixedLength => SqlDbType.Char,
            //    DbType.AnsiString => SqlDbType.VarChar,
            //    DbType.DateTime => SqlDbType.DateTime2,
            //    _ => throw new InvalidCastException("param type not handled")
            //};

            return new MySqlParameter(parameterName, dbType);
        }

        /// <summary>
        /// Create a new SQL connection to the server.
        /// </summary>
        public SqlManager(){
            string? dbString = System.Environment.GetEnvironmentVariable("SQLCONNSTR_eorzea");
            conn = new MySqlConnection(dbString);
            conn.Open();
        }

        ///// <summary>
        ///// Insert into the URL table
        ///// </summary>
        ///// <param name="key"></param>
        ///// <param name="url"></param>
        ///// <returns>if insert succeeded</returns>
        //public bool SqlUrlInsert(byte[] key, string url){
        //    var cmd = new SqlCommand(urlInsertString, conn);
        //    cmd.Parameters.Add(param("@col1",DbType.Binary));
        //    cmd.Parameters["@col1"].Value = key;
        //    cmd.Parameters.Add(param("@col2",DbType.AnsiStringFixedLength));
        //    cmd.Parameters["@col2"].Value = url;
        //    try
        //    {
        //        using (SqlDataReader reader = cmd.ExecuteReader())
        //        {
        //            reader.Close();
        //            return reader.RecordsAffected != 0;
        //        }
        //    }
        //    catch (SqlException)
        //    {
        //        return false;
        //    }
        //}

        ///// <summary>
        ///// Insert into the save table
        ///// </summary>
        ///// <param name="url"></param>
        ///// <param name="data"></param>
        ///// <returns></returns>
        //public bool SqlSaveMerge(string url, ReadProgress data){
        //    var cmd = new SqlCommand(saveMergeString, conn);
        //    cmd.Parameters.Add(param("@col1",DbType.AnsiStringFixedLength));
        //    cmd.Parameters["@col1"].Value = url;
        //    cmd.Parameters.Add(param("@col2", DbType.AnsiString));
        //    cmd.Parameters["@col2"].Value = data.SaveData;
        //    cmd.Parameters.Add(param("@accesstime",DbType.DateTime));
        //    cmd.Parameters["@accesstime"].Value = data.LastModified;
        //    using (SqlDataReader reader = cmd.ExecuteReader())
        //    {
        //        reader.Close();
        //        return reader.RecordsAffected != 0;
        //    }
        //}

        //public string? SqlUrlSelect(byte[] key){
        //    var cmd = new SqlCommand(urlSelectString, conn);
        //    cmd.Parameters.Add(param("@col1",DbType.Binary));
        //    cmd.Parameters["@col1"].Value = key;
        //    using(SqlDataReader reader = cmd.ExecuteReader()){
        //        reader.Read();
        //        if(reader.HasRows)
        //        {
        //            return (string)reader[0];
        //        }
        //        else
        //        {
        //            return null;
        //        }

        //    }
        //}

        public byte[] AddUser()
        {

            var rng = RandomNumberGenerator.Create();
            byte[] key = new byte[32];
            rng.GetBytes(key);

            var cmd = new MySqlCommand(addUserString, conn);
            cmd.Parameters.Add(param("?1", DbType.Binary));
            cmd.Parameters["?1"].Value = key;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                reader.Close();
                return key;
            }
        }

        public int? SelectUser(byte[] key)
        {
            var cmd = new MySqlCommand(selectUserString, conn);
            cmd.Parameters.Add(param("?1", DbType.Binary));
            cmd.Parameters["?1"].Value = key;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                if (reader.Read())
                {
                    return reader[0] as int?;
                }
            }
            return null;
        }

        public int? SelectItem(string gearset, string slot)
        {
            var cmd = new MySqlCommand(selectItemString, conn);
            cmd.Parameters.Add(param("?1", DbType.String));
            cmd.Parameters.Add(param("?2", DbType.String));
            cmd.Parameters["?1"].Value = gearset;
            cmd.Parameters["?2"].Value = slot;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                if (reader.Read())
                {
                    return reader[0] as int?;
                }
            }
            return null;
        }

        public bool InsertItem(string gearset, string slot)
        {
            var cmd = new MySqlCommand(insertItemString, conn);
            cmd.Parameters.Add(param("?1", DbType.String));
            cmd.Parameters.Add(param("?2", DbType.String));
            cmd.Parameters["?1"].Value = gearset;
            cmd.Parameters["?2"].Value = slot;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                reader.Close();
                return reader.RecordsAffected != 0;
            }
        }

        public int? SelectSingleTag(string tag)
        {
            var cmd = new MySqlCommand(selectTagIdString, conn);
            cmd.Parameters.Add(param("?1", DbType.String));
            cmd.Parameters["?1"].Value = tag;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
               if(reader.Read())
                {
                    return reader[0] as int?;
                }
            }
            return null;
        }

        public bool AddItemTag(string set, string slot, string tag, int user)
        {
            int? maybeTagId = SelectSingleTag(tag);
            if(maybeTagId == null)
            {
                return false;
            }

            var cmd = new MySqlCommand(addItemTagString, conn);
            cmd.Parameters.Add(param("?1", DbType.String));
            cmd.Parameters.Add(param("?2", DbType.String));
            cmd.Parameters.Add(param("?3", DbType.String));
            cmd.Parameters.Add(param("?4", DbType.Int32));
            cmd.Parameters["?1"].Value = set;
            cmd.Parameters["?2"].Value = slot;
            cmd.Parameters["?3"].Value = tag;
            cmd.Parameters["?4"].Value = user;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                reader.Close();
                return reader.RecordsAffected != 0;
            }
        }

        public bool RemoveItemTag(string set, string slot, string tag, int user)
        {
            int? maybeTagId = SelectSingleTag(tag);
            if (maybeTagId == null)
            {
                return false;
            }
            int? maybeItemId = SelectItem(set, slot);
            if(maybeItemId == null)
            {
                return false;
            }

            var cmd = new MySqlCommand(removeItemTagString, conn);
            cmd.Parameters.Add(param("?1", DbType.Int32));
            cmd.Parameters.Add(param("?2", DbType.Int32));
            cmd.Parameters.Add(param("?3", DbType.Int32));
            cmd.Parameters["?1"].Value = maybeItemId;
            cmd.Parameters["?2"].Value = maybeTagId;
            cmd.Parameters["?3"].Value = user;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                reader.Close();
                return reader.RecordsAffected != 0;
            }
        }

        public List<string> GetItemTags(Item item)
        {
            List<string> tagNames = [];

            var cmd = new MySqlCommand(itemTagSelect, conn);
            cmd.Parameters.Add(param("?1", DbType.String));
            cmd.Parameters.Add(param("?2", DbType.String));
            cmd.Parameters["?1"].Value = item.set;
            cmd.Parameters["?2"].Value = item.slot;
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                while(reader.Read())
                {
                    tagNames.Add(reader[2] as string);
                }
            }
            return tagNames;

        }

        /// <summary>
        /// Read data from the Tags table
        /// </summary>
        /// <returns></returns>
        public List<Tag> TagSelect()
        {
            var cmd = new MySqlCommand(selectAllTagsString, conn);
            List<Tag> tags = [];
            using (MySqlDataReader reader = cmd.ExecuteReader())
            {
                while(reader.Read())
                {
                    tags.Add(new Tag(reader.GetInt32(0), reader[1] as string, reader[2] as string, reader.GetInt32(3)));
                }
            }
            return tags;
        }

        protected virtual void Dispose(bool disposing)
        {
            if(disposing){
                conn.Dispose();
            }
        }
        public void Dispose()
        {
            // Dispose of unmanaged resources.
            Dispose(true);
            // Suppress finalization.
            GC.SuppressFinalize(this);
        }
    }
}